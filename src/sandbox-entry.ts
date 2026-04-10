/**
 * Commit Trust Gate — EmDash Plugin
 *
 * L4 governance layer for EmDash CMS.
 *
 * TAP tells you who signed the request.
 * x402 tells you the agent paid.
 * Commit tells you whether to trust it.
 *
 * This plugin sits at the boundary between L3 (identity, payment) and L4 (governance).
 * It gates content mutations on behavioral trust scores from the Commit API,
 * and logs commitment events to build each agent's behavioral profile over time.
 */

import { definePlugin } from "emdash";
import { runTrustGate, resolveAgentId, isCollectionInScope } from "./trust-gate.js";
import { submitAttestation } from "./commit-api.js";
import { DEFAULT_SETTINGS } from "./types.js";
import type { PluginSettings, TrustAuditRecord } from "./types.js";

export default definePlugin({
  id: "@commit-eco/emdash-trust",
  version: "0.1.0",
  capabilities: ["read:content", "network:fetch:any"],

  storage: {
    // Audit log of trust check results (last 1000 per agent)
    trustChecks: {
      indexes: ["agentId", "checkedAt", "pass"],
    },
    // Outbound attestation buffer (retry queue for Commit API submissions)
    attestationQueue: {
      indexes: ["status", "createdAt"],
    },
  },

  admin: {
    entry: "@commit-eco/emdash-trust/admin",
    settingsSchema: {
      commitApiUrl: {
        type: "string",
        label: "Commit API URL",
        default: DEFAULT_SETTINGS.commitApiUrl,
        description: "Base URL for the Commit Trust API",
      },
      trustThreshold: {
        type: "number",
        label: "Minimum Trust Score",
        default: DEFAULT_SETTINGS.trustThreshold,
        min: 0,
        max: 100,
        description: "Agents below this score (0-100) are blocked",
      },
      blockUnknownAgents: {
        type: "boolean",
        label: "Block Unknown Agents",
        default: DEFAULT_SETTINGS.blockUnknownAgents,
        description: "Block agents not registered in Commit",
      },
      humanBypass: {
        type: "boolean",
        label: "Allow Human Users",
        default: DEFAULT_SETTINGS.humanBypass,
        description: "Skip trust checks for authenticated human users",
      },
      logOnly: {
        type: "boolean",
        label: "Log-Only Mode",
        default: DEFAULT_SETTINGS.logOnly,
        description: "Record trust results without blocking (for testing)",
      },
      collections: {
        type: "string",
        label: "Protected Collections",
        default: DEFAULT_SETTINGS.collections,
        description: "Comma-separated collection names to gate, or * for all",
      },
      demoAgents: {
        type: "json",
        label: "Demo Agents (optional)",
        default: DEFAULT_SETTINGS.demoAgents,
        description:
          'Synthetic trust scores for demo mode. JSON object mapping agent ID → score (0-100). ' +
          'Matched agents bypass the Commit API and return the configured score directly. ' +
          'Example: { "agent-alpha": 82, "agent-beta": 31 }. Leave empty to use live API only.',
      },
    },
    widgets: [
      { id: "trust-overview", title: "Agent Trust", size: "half" },
      { id: "recent-blocks", title: "Recent Blocks", size: "half" },
    ],
    pages: [
      { path: "/trust-dashboard", label: "Trust Dashboard", icon: "shield" },
    ],
  },

  hooks: {
    /**
     * Trust Gate: block content mutations from untrusted agents.
     *
     * Runs FIRST (priority: 10) to minimize wasted processing.
     * Error policy: abort — a failed trust check blocks the save.
     */
    "content:beforeSave": {
      priority: 10,
      timeout: 3000,
      errorPolicy: "abort",
      handler: async (event, ctx) => {
        const settings: PluginSettings = {
          ...DEFAULT_SETTINGS,
          ...((await ctx.settings?.get()) ?? {}),
        };

        const { content, collection, isNew } = event;

        // Check if this collection is in scope
        if (!isCollectionInScope(collection, settings.collections)) {
          return content; // pass through unchanged
        }

        // Human bypass: if the actor is a human editor, skip the trust check
        // (EmDash doesn't yet expose agent vs human distinction — we check for
        //  known agent signals: _commitAgentId, Bearer token, no interactive session)
        if (settings.humanBypass && ctx.user && !content["_commitAgentId"]) {
          // If there's an interactive session user with no agent ID override, treat as human
          const isLikelyHuman = ctx.user?.email && !ctx.user.email.includes("agent");
          if (isLikelyHuman) {
            return content;
          }
        }

        // Resolve agent identity
        const agentId = resolveAgentId(content as Record<string, unknown>, ctx);

        if (!agentId) {
          if (settings.blockUnknownAgents && !settings.logOnly) {
            throw new Error(
              "[Commit] Cannot verify agent identity. Include _commitAgentId in content or authenticate with a registered agent credential."
            );
          }
          // Unknown identity but not blocking — log and continue
          console.warn("[commit-trust] Agent identity unresolvable, allowing (blockUnknownAgents=false or logOnly=true)");
          return content;
        }

        // Run the trust gate
        const action = isNew ? "create" : "update";
        const record: TrustAuditRecord = await runTrustGate({
          agentId,
          collection,
          action,
          settings,
        });

        // Store audit record (non-blocking)
        try {
          await ctx.storage.trustChecks.create({
            ...record,
            createdAt: record.checkedAt,
          });
        } catch (e) {
          console.warn("[commit-trust] Failed to store audit record:", e);
        }

        // Pass content through (trust gate either passed or we're in log-only mode)
        return content;
      },
    },

    /**
     * Behavioral Logging: emit commitment events after successful saves.
     *
     * Runs LAST (priority: 900) — side effect only, must not block.
     * Error policy: continue — attestation failure never blocks the user.
     */
    "content:afterSave": {
      priority: 900,
      timeout: 5000,
      errorPolicy: "continue",
      handler: async (event, ctx) => {
        const settings: PluginSettings = {
          ...DEFAULT_SETTINGS,
          ...((await ctx.settings?.get()) ?? {}),
        };

        const { content, collection, isNew } = event;

        if (!isCollectionInScope(collection, settings.collections)) return;

        const agentId = resolveAgentId(content as Record<string, unknown>, ctx);
        if (!agentId) return;

        // Get the trust score from the most recent audit record for this agent
        let trustScore = 0;
        try {
          const recent = await ctx.storage.trustChecks.list({
            where: { agentId },
            limit: 1,
            orderBy: { checkedAt: "desc" },
          });
          trustScore = recent[0]?.score ?? 0;
        } catch {}

        // Submit behavioral commitment attestation to Commit
        const result = await submitAttestation(settings.commitApiUrl, {
          agentId,
          collection,
          action: isNew ? "create" : "update",
          contentId: String(content.id ?? content._id ?? "unknown"),
          siteUrl: ctx.site?.url ?? "unknown",
          trustScore,
          timestamp: new Date().toISOString(),
        });

        if (!result.queued && !result.attestationId) {
          // Queue for retry
          try {
            await ctx.storage.attestationQueue.create({
              agentId,
              collection,
              action: isNew ? "create" : "update",
              contentId: String(content.id ?? content._id ?? "unknown"),
              status: "pending",
              createdAt: new Date().toISOString(),
              retryCount: 0,
            });
          } catch (e) {
            console.warn("[commit-trust] Failed to queue attestation:", e);
          }
        }
      },
    },

    /**
     * Trust Gate for deletions.
     * Deletes are content mutations — same trust requirements.
     */
    "content:beforeDelete": {
      priority: 10,
      timeout: 3000,
      errorPolicy: "abort",
      handler: async (event, ctx) => {
        const settings: PluginSettings = {
          ...DEFAULT_SETTINGS,
          ...((await ctx.settings?.get()) ?? {}),
        };

        const { id, collection } = event;

        if (!isCollectionInScope(collection, settings.collections)) return;

        // For deletions, try to resolve agent from ctx only
        const agentId = resolveAgentId({}, ctx);

        if (!agentId) {
          if (settings.blockUnknownAgents && !settings.logOnly) {
            throw new Error(
              "[Commit] Cannot verify agent identity for delete operation."
            );
          }
          return;
        }

        await runTrustGate({
          agentId,
          collection,
          action: "delete",
          settings,
        });
      },
    },

    /**
     * Log deletion as behavioral event.
     */
    "content:afterDelete": {
      priority: 900,
      timeout: 5000,
      errorPolicy: "continue",
      handler: async (event, ctx) => {
        const settings: PluginSettings = {
          ...DEFAULT_SETTINGS,
          ...((await ctx.settings?.get()) ?? {}),
        };

        const { id, collection } = event;
        if (!isCollectionInScope(collection, settings.collections)) return;

        const agentId = resolveAgentId({}, ctx);
        if (!agentId) return;

        await submitAttestation(settings.commitApiUrl, {
          agentId,
          collection,
          action: "delete",
          contentId: String(id),
          siteUrl: ctx.site?.url ?? "unknown",
          trustScore: 0,
          timestamp: new Date().toISOString(),
        });
      },
    },
  },

  routes: {
    /**
     * GET /_emdash/plugins/@commit-eco/emdash-trust/trust-status?agent=<id>
     *
     * Site pages can query trust status for rendering decisions.
     * Example: hide AI-generated content from low-trust agents until reviewed.
     *
     * This is the integration point for x402: call this endpoint
     * before x402.enforce() to add a trust layer on top of payment.
     *
     * Usage in Astro page:
     *   const trust = await fetch("/_emdash/plugins/@commit-eco/emdash-trust/trust-status?agent=mybot");
     *   const { pass, score } = await trust.json();
     *   if (!pass) return Astro.redirect("/403");
     *   const result = await Astro.locals.x402.enforce(Astro.request, { price: "$0.01" });
     */
    "trust-status": {
      handler: async (ctx) => {
        const agentId = ctx.url.searchParams.get("agent");
        if (!agentId) {
          return Response.json({ error: "agent parameter required" }, { status: 400 });
        }

        const settings: PluginSettings = {
          ...DEFAULT_SETTINGS,
          ...((await ctx.settings?.get()) ?? {}),
        };

        const { checkAgentTrust } = await import("./commit-api.js");
        const result = await checkAgentTrust(agentId, settings);

        return Response.json({
          entityId: result.entityId,
          pass: result.pass,
          score: result.score,
          threshold: result.threshold,
          reason: result.reason ?? null,
          checkedAt: result.checkedAt,
        });
      },
    },

    /**
     * POST /_emdash/plugins/@commit-eco/emdash-trust/commitment-relay
     *
     * Commitment Relay: authenticated users (World ID verified) can
     * contribute behavioral signals — visit patterns, content engagement.
     *
     * "N verified humans returned M times" is a trust signal Commit
     * can use to validate agent-generated content quality.
     *
     * Body: { agentId: string, worldIdProof?: string, event: "visit"|"return"|"convert" }
     */
    "commitment-relay": {
      handler: async (ctx) => {
        let body: unknown;
        try {
          body = await ctx.request.json();
        } catch {
          return Response.json({ error: "Invalid JSON body" }, { status: 400 });
        }

        const { agentId, worldIdProof, event: eventType } = body as {
          agentId?: string;
          worldIdProof?: string;
          event?: string;
        };

        if (!agentId || !eventType) {
          return Response.json(
            { error: "agentId and event are required" },
            { status: 400 }
          );
        }

        const validEvents = ["visit", "return", "convert"];
        if (!validEvents.includes(eventType)) {
          return Response.json(
            { error: `event must be one of: ${validEvents.join(", ")}` },
            { status: 400 }
          );
        }

        // V1: World ID verification stub
        // In production: verify worldIdProof via World ID API before accepting
        const humanVerified = Boolean(worldIdProof);

        // Store as a commitment event
        const record = {
          agentId,
          humanVerified,
          eventType,
          timestamp: new Date().toISOString(),
          status: "pending",
          createdAt: new Date().toISOString(),
        };

        await ctx.storage.attestationQueue.create(record);

        return Response.json({
          ok: true,
          queued: true,
          message: humanVerified
            ? "Verified human commitment recorded."
            : "Commitment recorded (unverified). Add World ID proof for stronger signal.",
          event: record,
        });
      },
    },

    /**
     * POST /_emdash/plugins/@commit-eco/emdash-trust/x402-signal
     *
     * x402 Payment Signal: log a completed x402 payment as a commitment event.
     *
     * Site builders call this AFTER x402 enforcement succeeds:
     *   const payment = await Astro.locals.x402.enforce(Astro.request, {...});
     *   if (!(payment instanceof Response)) {
     *     await fetch("/_emdash/plugins/@commit-eco/emdash-trust/x402-signal", {
     *       method: "POST",
     *       body: JSON.stringify({ agentId: "...", amount: "0.01", network: "eip155:8453" })
     *     });
     *   }
     *
     * A payment is the strongest L3 commitment signal: the agent had real value
     * at stake. Commit uses these to weight behavioral trust scores upward.
     */
    "x402-signal": {
      handler: async (ctx) => {
        let body: unknown;
        try {
          body = await ctx.request.json();
        } catch {
          return Response.json({ error: "Invalid JSON body" }, { status: 400 });
        }

        const { agentId, amount, network, contentId } = body as {
          agentId?: string;
          amount?: string;
          network?: string;
          contentId?: string;
        };

        if (!agentId || !amount) {
          return Response.json(
            { error: "agentId and amount are required" },
            { status: 400 }
          );
        }

        const settings: PluginSettings = {
          ...DEFAULT_SETTINGS,
          ...((await ctx.settings?.get()) ?? {}),
        };

        // Log as high-weight commitment event (financial skin in the game)
        const record = {
          agentId,
          commitmentType: "x402_payment",
          amount,
          network: network ?? "unknown",
          contentId: contentId ?? "unknown",
          status: "pending",
          createdAt: new Date().toISOString(),
        };

        await ctx.storage.attestationQueue.create(record);

        // Also submit to Commit API immediately (financial signals are high priority)
        const { submitAttestation } = await import("./commit-api.js");
        await submitAttestation(settings.commitApiUrl, {
          agentId,
          collection: "x402",
          action: "create",
          contentId: contentId ?? "payment",
          siteUrl: ctx.site?.url ?? "unknown",
          trustScore: 100, // payment = max commitment signal
          timestamp: new Date().toISOString(),
        });

        return Response.json({
          ok: true,
          message: "x402 payment logged as commitment signal. This improves the agent's trust score.",
          record,
        });
      },
    },
  },
});

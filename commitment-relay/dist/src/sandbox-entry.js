/**
 * Commitment Relay — EmDash Plugin
 *
 * Collects opt-in behavioral engagement from human readers and exposes
 * aggregate commitment signals to the Commit trust protocol.
 *
 * Core thesis: when N verified humans return to a site M times and pay
 * with x402, that is a stronger trust signal than any agent attestation.
 * Real people with skin in the game cannot be faked.
 *
 * Routes:
 *   POST /event          — receive engagement event from client script
 *   POST /x402-signal    — receive x402 payment signal
 *   GET  /stats          — aggregate stats (public: N humans, M sessions)
 *   GET  /script.js      — serve lightweight tracking script
 *   GET  /widget.js      — serve social proof widget script
 *
 * Privacy model:
 *   - sessionId = random per-device token, no PII
 *   - World ID nullifier = ZK pseudonym (stable per appId+action+human, reveals nothing)
 *   - Server stores aggregates keyed by sessionId or nullifierHash
 *   - No individual behavioral data is forwarded to Commit API — only aggregates
 */
import { definePlugin, ulid } from "emdash";
import { computeRelayScore, summarizeSignals } from "./score.js";
import { verifyWorldIdProof, isProofWellFormed } from "./world-id.js";
import { getTrackingScript, getWidgetScript } from "./tracking-script.js";
import { DEFAULT_SETTINGS } from "./types.js";
/** Load settings from KV store (convention: "settings:<key>" prefix) */
async function loadSettings(kv) {
    const kvList = await kv.list("settings:");
    const overrides = Object.fromEntries(kvList.map(({ key, value }) => [key.slice("settings:".length), value]));
    return { ...DEFAULT_SETTINGS, ...overrides };
}
function pluginDefinition() {
    return definePlugin({
        id: "@commit-eco/commitment-relay",
        version: "0.1.0",
        capabilities: ["network:fetch:any"],
        storage: {
            commitments: {
                indexes: ["sessionId", "nullifierHash", "humanVerified", "verificationLevel", "updatedAt"],
                uniqueIndexes: ["sessionId"],
            },
            payments: {
                indexes: ["sessionId", "createdAt"],
            },
        },
        admin: {
            settingsSchema: {
                commitApiUrl: {
                    type: "string",
                    label: "Commit API URL",
                    default: DEFAULT_SETTINGS.commitApiUrl,
                    description: "Base URL for the Commit Trust API (leave empty to disable forwarding)",
                },
                siteId: {
                    type: "string",
                    label: "Site ID",
                    default: DEFAULT_SETTINGS.siteId,
                    description: "Your site's identifier in the Commit network",
                },
                worldIdAppId: {
                    type: "string",
                    label: "World ID App ID",
                    default: DEFAULT_SETTINGS.worldIdAppId,
                    description: "App ID from developer.worldcoin.org",
                },
                worldIdAction: {
                    type: "string",
                    label: "World ID Action",
                    default: DEFAULT_SETTINGS.worldIdAction,
                    description: "Action ID for nullifier scoping (use site-specific value)",
                },
                deepSessionThreshold: {
                    type: "number",
                    label: "Deep Session Threshold",
                    default: DEFAULT_SETTINGS.deepSessionThreshold,
                    min: 1,
                    max: 50,
                    description: "Sessions required to count as a 'deep engagement'",
                },
                requireVerification: {
                    type: "boolean",
                    label: "Require World ID Verification",
                    default: DEFAULT_SETTINGS.requireVerification,
                    description: "Only accept verified humans (unverified data has lower weight by default)",
                },
                forwardToCommit: {
                    type: "boolean",
                    label: "Forward to Commit API",
                    default: DEFAULT_SETTINGS.forwardToCommit,
                    description: "Send aggregate signals to the Commit trust network",
                },
            },
            widgets: [
                { id: "relay-stats", title: "Human Engagement", size: "half" },
                { id: "relay-recent", title: "Recent Signals", size: "half" },
            ],
            pages: [
                { path: "/relay-dashboard", label: "Commitment Relay", icon: "users" },
            ],
        },
        routes: {
            /**
             * GET /admin
             *
             * Native plugin admin — served by the React admin bundle (admin.js).
             * This route exists to satisfy EmDash marketplace validation.
             * In trusted/native mode, the host serves admin.js directly.
             */
            admin: {
                handler: async (_ctx) => {
                    return Response.json({ message: "Admin served via React admin bundle" }, { status: 200 });
                },
            },
            /**
             * POST /event
             *
             * Receive an engagement event from the client-side tracking script.
             * Upserts the session's commitment aggregate.
             *
             * Body: EngagementEvent
             *
             * Flow:
             * 1. Validate sessionId and event shape
             * 2. If worldIdProof present: verify via World ID API
             * 3. Upsert commitment aggregate (merge with existing data)
             * 4. Recompute commitment score
             * 5. If forwardToCommit: submit updated aggregate to Commit API
             */
            event: {
                handler: async (ctx) => {
                    const settings = await loadSettings(ctx.kv);
                    let body;
                    try {
                        body = await ctx.request.json();
                    }
                    catch {
                        return Response.json({ error: "Invalid JSON body" }, { status: 400 });
                    }
                    const event = body;
                    if (!event.sessionId || typeof event.sessionId !== "string") {
                        return Response.json({ error: "sessionId required" }, { status: 400 });
                    }
                    if (event.sessionId.length > 64) {
                        return Response.json({ error: "sessionId too long" }, { status: 400 });
                    }
                    // Validate numeric fields (client-side data is not trusted)
                    const visitCount = Math.max(0, Math.min(100000, Number(event.visitCount) || 0));
                    const totalSeconds = Math.max(0, Math.min(3600 * 24 * 365, Number(event.totalSeconds) || 0));
                    const sessions = Math.max(0, Math.min(100000, Number(event.sessions) || 0));
                    if (settings.requireVerification && !event.worldIdProof) {
                        return Response.json({ error: "World ID verification required (requireVerification=true)" }, { status: 403 });
                    }
                    // ── World ID Verification ───────────────────────────────────────
                    let humanVerified = false;
                    let verificationLevel;
                    let nullifierHash;
                    if (event.worldIdProof && isProofWellFormed(event.worldIdProof)) {
                        const result = await verifyWorldIdProof(event.worldIdProof, settings.worldIdAppId, settings.worldIdAction, event.sessionId // signal = sessionId ties the proof to this session
                        );
                        if (result.valid) {
                            humanVerified = true;
                            verificationLevel = result.verificationLevel;
                            nullifierHash = result.nullifierHash;
                        }
                        // If invalid but not required, we still accept the data with lower weight
                    }
                    // ── Upsert Commitment Aggregate ─────────────────────────────────
                    const now = new Date().toISOString();
                    let existing = null;
                    let existingId;
                    try {
                        const results = await ctx.storage.commitments.query({
                            where: { sessionId: event.sessionId },
                            limit: 1,
                        });
                        const item = results.items[0];
                        if (item) {
                            existingId = item.id;
                            existing = item.data;
                        }
                    }
                    catch {
                        // Storage query failed — proceed as new record
                    }
                    // If we have a nullifier hash, check if this human already has a record
                    // and migrate the session data to the nullifier-keyed record
                    if (nullifierHash && !existing) {
                        try {
                            const verified = await ctx.storage.commitments.query({
                                where: { nullifierHash },
                                limit: 1,
                            });
                            const item = verified.items[0];
                            if (item) {
                                existingId = item.id;
                                existing = item.data;
                            }
                        }
                        catch { }
                    }
                    const merged = existing
                        ? {
                            ...existing,
                            // Merge behavioral data — take the max to prevent regression
                            visitCount: Math.max(existing.visitCount, visitCount),
                            totalSeconds: Math.max(existing.totalSeconds, totalSeconds),
                            sessions: Math.max(existing.sessions, sessions),
                            // Update verification if newly verified
                            humanVerified: existing.humanVerified || humanVerified,
                            verificationLevel: existing.verificationLevel ?? verificationLevel,
                            nullifierHash: existing.nullifierHash ?? nullifierHash,
                            lastSeen: event.lastSeen || now,
                            updatedAt: now,
                        }
                        : {
                            sessionId: event.sessionId,
                            visitCount,
                            totalSeconds,
                            sessions,
                            humanVerified,
                            verificationLevel,
                            nullifierHash,
                            paymentCount: 0,
                            totalPaid: 0,
                            firstSeen: event.firstSeen || now,
                            lastSeen: event.lastSeen || now,
                            createdAt: now,
                            updatedAt: now,
                        };
                    // Recompute score
                    merged.score = computeRelayScore({
                        visitCount: merged.visitCount,
                        totalSeconds: merged.totalSeconds,
                        sessions: merged.sessions,
                        paymentCount: merged.paymentCount,
                        humanVerified: merged.humanVerified,
                        verificationLevel: merged.verificationLevel,
                        firstSeenMs: new Date(merged.firstSeen).getTime(),
                        lastSeenMs: new Date(merged.lastSeen).getTime(),
                    });
                    // Upsert to storage
                    try {
                        const recordId = existingId ?? ulid();
                        await ctx.storage.commitments.put(recordId, merged);
                    }
                    catch (e) {
                        console.error("[commitment-relay] Storage error:", e);
                        return Response.json({ error: "Storage error" }, { status: 500 });
                    }
                    // ── Forward to Commit API ─────────────────────────────────────
                    if (settings.forwardToCommit && settings.commitApiUrl && settings.siteId && ctx.http) {
                        forwardToCommitApi(ctx, settings, merged).catch(() => {
                            // Non-blocking — forwarding failure doesn't affect the response
                        });
                    }
                    return Response.json({
                        ok: true,
                        score: merged.score,
                        humanVerified,
                        verificationLevel: verificationLevel ?? null,
                        message: humanVerified
                            ? `Verified ${verificationLevel} human. Your engagement signals are now sybil-resistant.`
                            : "Engagement recorded. Verify with World ID for stronger signals.",
                    });
                },
            },
            /**
             * POST /x402-signal
             *
             * Log an x402 payment as a commitment signal.
             *
             * Call this from your Astro page after x402.enforce() succeeds:
             *
             *   const payment = await Astro.locals.x402.enforce(request, { price: "$0.01" });
             *   if (!(payment instanceof Response)) {
             *     // Payment succeeded — log as commitment
             *     await fetch("/_emdash/plugins/@commit-eco/commitment-relay/x402-signal", {
             *       method: "POST",
             *       body: JSON.stringify({
             *         sessionId: cookies.get("commit_relay_session") || "agent:"+agentId,
             *         amount: "0.01",
             *         network: "eip155:8453",
             *         contentId: Astro.url.pathname,
             *       })
             *     });
             *   }
             *
             * Payments are the strongest commitment signal: real money with real cost.
             * Even a $0.01 payment is orders of magnitude harder to fake than a visit.
             */
            "x402-signal": {
                handler: async (ctx) => {
                    const settings = await loadSettings(ctx.kv);
                    let body;
                    try {
                        body = await ctx.request.json();
                    }
                    catch {
                        return Response.json({ error: "Invalid JSON body" }, { status: 400 });
                    }
                    const signal = body;
                    if (!signal.sessionId || !signal.amount) {
                        return Response.json({ error: "sessionId and amount required" }, { status: 400 });
                    }
                    const now = new Date().toISOString();
                    // Log payment record
                    const paymentRecord = {
                        sessionId: signal.sessionId,
                        amount: String(signal.amount),
                        network: String(signal.network ?? "unknown"),
                        contentId: signal.contentId ? String(signal.contentId) : undefined,
                        timestamp: now,
                        createdAt: now,
                    };
                    try {
                        await ctx.storage.payments.put(ulid(), paymentRecord);
                    }
                    catch (e) {
                        console.warn("[commitment-relay] Failed to store payment:", e);
                    }
                    // Update the commitment aggregate for this session
                    try {
                        const results = await ctx.storage.commitments.query({
                            where: { sessionId: signal.sessionId },
                            limit: 1,
                        });
                        const existingItem = results.items[0];
                        if (existingItem) {
                            const record = existingItem.data;
                            const paid = parseFloat(signal.amount) || 0;
                            const updated = {
                                ...record,
                                paymentCount: record.paymentCount + 1,
                                totalPaid: record.totalPaid + paid,
                                updatedAt: now,
                                lastSeen: now,
                            };
                            updated.score = computeRelayScore({
                                visitCount: updated.visitCount,
                                totalSeconds: updated.totalSeconds,
                                sessions: updated.sessions,
                                paymentCount: updated.paymentCount,
                                humanVerified: updated.humanVerified,
                                verificationLevel: updated.verificationLevel,
                                firstSeenMs: new Date(updated.firstSeen).getTime(),
                                lastSeenMs: new Date(updated.lastSeen).getTime(),
                            });
                            await ctx.storage.commitments.put(existingItem.id, updated);
                        }
                        else {
                            // No existing session — create a payment-only record
                            const newRecord = {
                                sessionId: signal.sessionId,
                                score: computeRelayScore({
                                    visitCount: 0,
                                    totalSeconds: 0,
                                    sessions: 0,
                                    paymentCount: 1,
                                    humanVerified: false,
                                    firstSeenMs: Date.now(),
                                    lastSeenMs: Date.now(),
                                }),
                                visitCount: 0,
                                totalSeconds: 0,
                                sessions: 0,
                                humanVerified: false,
                                paymentCount: 1,
                                totalPaid: parseFloat(signal.amount) || 0,
                                firstSeen: now,
                                lastSeen: now,
                                createdAt: now,
                                updatedAt: now,
                            };
                            await ctx.storage.commitments.put(ulid(), newRecord);
                        }
                    }
                    catch (e) {
                        console.warn("[commitment-relay] Failed to update commitment for payment:", e);
                    }
                    // Forward payment to Commit API immediately (high-priority signal)
                    if (settings.forwardToCommit && settings.commitApiUrl && settings.siteId && ctx.http) {
                        ctx.http.fetch(`${settings.commitApiUrl}/v1/relay/payment`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                                siteId: settings.siteId,
                                sessionId: signal.sessionId,
                                amount: signal.amount,
                                network: signal.network ?? "unknown",
                                contentId: signal.contentId,
                                timestamp: now,
                            }),
                        }).catch(() => { });
                    }
                    return Response.json({
                        ok: true,
                        message: "x402 payment logged as commitment signal. This improves trust score for this session.",
                    });
                },
            },
            /**
             * GET /stats
             *
             * Returns aggregate commitment stats — public endpoint.
             * Exposes: "N verified humans have returned M times"
             *
             * Used by:
             * - Social proof widgets on the site
             * - Commit API as site-level behavioral signal
             * - Publishers to verify reader engagement
             */
            stats: {
                handler: async (ctx) => {
                    const settings = await loadSettings(ctx.kv);
                    let allRecords = [];
                    try {
                        // Fetch all commitment records (in real use, paginate or pre-aggregate)
                        const result = await ctx.storage.commitments.query({
                            limit: 10000,
                        });
                        allRecords = result.items.map(item => item.data);
                    }
                    catch {
                        return Response.json({ error: "Storage error" }, { status: 500 });
                    }
                    const verifiedHumans = allRecords.filter(r => r.humanVerified).length;
                    const orbVerifiedHumans = allRecords.filter(r => r.verificationLevel === "orb").length;
                    const totalSessions = allRecords.reduce((sum, r) => sum + r.sessions, 0);
                    const deepEngagements = allRecords.filter(r => r.sessions >= settings.deepSessionThreshold).length;
                    const paymentCount = allRecords.reduce((sum, r) => sum + r.paymentCount, 0);
                    const stats = {
                        verifiedHumans,
                        orbVerifiedHumans,
                        totalSessions,
                        deepEngagements,
                        paymentCount,
                        summary: summarizeSignals({
                            verifiedHumans,
                            orbVerifiedHumans,
                            totalSessions,
                            deepEngagements,
                            paymentCount,
                        }),
                        updatedAt: new Date().toISOString(),
                    };
                    return Response.json(stats, {
                        headers: {
                            // Allow sites to cache stats for 5 minutes
                            "Cache-Control": "public, max-age=300",
                        },
                    });
                },
            },
            /**
             * GET /script.js
             *
             * Serve the lightweight client-side tracking script.
             *
             * Usage in Astro page:
             *   <script
             *     src="/_emdash/plugins/@commit-eco/commitment-relay/script.js"
             *     data-endpoint="/_emdash/plugins/@commit-eco/commitment-relay/event"
             *     data-world-id-app="app_your_id"
             *     data-world-id-action="commitment-relay"
             *   ></script>
             *
             * Or with a commit button:
             *   <button onclick="CommitRelay.verify(
             *     (r) => alert('Thanks! Level: ' + r.verificationLevel),
             *     (e) => console.error(e)
             *   )">Verify with World ID</button>
             */
            "script.js": {
                handler: async (_ctx) => {
                    const script = getTrackingScript();
                    return new Response(script, {
                        headers: {
                            "Content-Type": "application/javascript; charset=utf-8",
                            "Cache-Control": "public, max-age=3600",
                        },
                    });
                },
            },
            /**
             * GET /widget.js
             *
             * Serve the social proof badge script.
             *
             * Usage:
             *   <div id="commit-badge"></div>
             *   <script
             *     src="/_emdash/plugins/@commit-eco/commitment-relay/widget.js"
             *     data-target="#commit-badge"
             *     data-label="Trusted by:"
             *   ></script>
             */
            "widget.js": {
                handler: async (_ctx) => {
                    const script = getWidgetScript();
                    return new Response(script, {
                        headers: {
                            "Content-Type": "application/javascript; charset=utf-8",
                            "Cache-Control": "public, max-age=3600",
                        },
                    });
                },
            },
        },
    });
}
/** Native-format entry point: createPlugin is the convention for trusted plugins */
export function createPlugin() {
    return pluginDefinition();
}
export default createPlugin;
// ── Internal: Forward aggregate to Commit API ──────────────────────────────
async function forwardToCommitApi(ctx, settings, record) {
    try {
        await ctx.http.fetch(`${settings.commitApiUrl}/v1/relay/engagement`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                siteId: settings.siteId,
                siteUrl: ctx.site?.url ?? "unknown",
                sessionId: record.sessionId,
                nullifierHash: record.nullifierHash ?? null,
                humanVerified: record.humanVerified,
                verificationLevel: record.verificationLevel ?? null,
                score: record.score,
                visitCount: record.visitCount,
                totalSeconds: record.totalSeconds,
                sessions: record.sessions,
                paymentCount: record.paymentCount,
                totalPaid: record.totalPaid,
                firstSeen: record.firstSeen,
                lastSeen: record.lastSeen,
            }),
        });
    }
    catch (e) {
        console.warn("[commitment-relay] Failed to forward to Commit API:", e);
    }
}
//# sourceMappingURL=sandbox-entry.js.map
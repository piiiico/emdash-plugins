/**
 * Trust gate logic for content:beforeSave and content:beforeDelete hooks.
 *
 * Extracts the agent identity from the hook context, checks trust,
 * and throws to block the mutation if trust is insufficient.
 */

import { checkAgentTrust } from "./commit-api.js";
import type { PluginSettings, TrustCheckResult, TrustAuditRecord } from "./types.js";

/**
 * Resolve the agent ID from the hook event and context.
 *
 * EmDash docs don't specify whether content:beforeSave exposes the
 * authenticated user — this function tries multiple resolution strategies.
 *
 * Priority:
 * 1. Content metadata field `_commitAgentId` (agent self-declares)
 * 2. Context user object (if EmDash exposes auth via ctx.user)
 * 3. Request authorization header (Bearer token prefix)
 * 4. Synthetic ID from content metadata creator field
 */
export function resolveAgentId(
  content: Record<string, unknown>,
  ctx: { user?: { id?: string; email?: string }; request?: Request }
): string | null {
  // 1. Agent self-declares via content metadata
  if (typeof content["_commitAgentId"] === "string") {
    return content["_commitAgentId"];
  }

  // 2. EmDash exposes authenticated user via ctx.user
  if (ctx.user?.id) {
    return `emdash-user:${ctx.user.id}`;
  }
  if (ctx.user?.email) {
    return `emdash-email:${ctx.user.email}`;
  }

  // 3. Extract from Authorization header (Bearer token prefix as fingerprint)
  const authHeader = ctx.request?.headers?.get("Authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7);
    // Use first 16 chars of token as a stable identifier
    return `emdash-token:${token.slice(0, 16)}`;
  }

  // 4. Check if content has a creator/author field
  const creator = content["creator"] ?? content["author"] ?? content["_author"];
  if (typeof creator === "string") {
    return `emdash-creator:${creator}`;
  }

  return null;
}

/**
 * Determine if a collection is in scope for trust gating.
 */
export function isCollectionInScope(
  collection: string,
  collectionsConfig: string
): boolean {
  if (collectionsConfig === "*") return true;
  const allowed = collectionsConfig
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);
  return allowed.includes(collection);
}

/**
 * Run the trust gate for a content mutation.
 *
 * Returns a TrustAuditRecord for logging.
 * Throws with a clear message if the agent is blocked.
 */
export async function runTrustGate(params: {
  agentId: string;
  collection: string;
  action: "create" | "update" | "delete";
  settings: PluginSettings;
}): Promise<TrustAuditRecord> {
  const { agentId, collection, action, settings } = params;

  const result: TrustCheckResult = await checkAgentTrust(agentId, settings);

  const record: TrustAuditRecord = {
    id: crypto.randomUUID(),
    agentId,
    collection,
    action,
    pass: result.pass,
    score: result.score,
    threshold: result.threshold,
    reason: result.reason,
    logOnly: settings.logOnly,
    checkedAt: result.checkedAt,
  };

  // Block the mutation if trust fails (unless in log-only mode)
  if (!result.pass && !settings.logOnly) {
    const scoreText = result.score >= 0 ? `score ${result.score}/100` : "score unknown";
    const reasonText = result.reason ?? "BELOW_THRESHOLD";
    throw new Error(
      `[Commit] Agent "${agentId}" blocked from ${action} in "${collection}". ` +
      `Trust ${scoreText} below threshold ${result.threshold}/100. ` +
      `Reason: ${reasonText}. ` +
      `Check your trust profile at commit.eco.`
    );
  }

  if (!result.pass && settings.logOnly) {
    console.warn(
      `[commit-trust] LOG-ONLY: Agent "${agentId}" would be blocked ` +
      `(score ${result.score}, threshold ${result.threshold})`
    );
  }

  return record;
}

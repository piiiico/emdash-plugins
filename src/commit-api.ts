/**
 * Commit Trust API client
 *
 * The Commit API computes trust scores from behavioral commitment signals:
 * longevity, financial health, operational activity. An agent's trust score
 * represents the weight of evidence that it will act in good faith.
 *
 * Real endpoint: GET /api/business/search?q=<entity_id>
 * Planned endpoint: GET /v1/trust/{entity_id}/check (from commit-trust-engine-design.md)
 */

import type { TrustCheckResult, CommitSearchResult, PluginSettings } from "./types.js";

/**
 * Check whether an agent meets the trust threshold.
 *
 * Strategy:
 * 1. Query Commit API with the agent identifier
 * 2. Use the `signals.overall` score (0-100)
 * 3. Compare against the configured threshold
 * 4. Fail-open on API errors (log, don't block)
 */
export async function checkAgentTrust(
  agentId: string,
  settings: Pick<PluginSettings, "commitApiUrl" | "trustThreshold" | "blockUnknownAgents" | "demoAgents">
): Promise<TrustCheckResult> {
  const checkedAt = new Date().toISOString();
  const { commitApiUrl, trustThreshold, blockUnknownAgents, demoAgents } = settings;

  // Demo mode: if the agent ID has a synthetic score configured, return it
  // without making an API call. Enables live demos with a full trust gradient.
  if (demoAgents && Object.prototype.hasOwnProperty.call(demoAgents, agentId)) {
    const score = demoAgents[agentId] as number;
    const pass = score >= trustThreshold;
    console.info(`[commit-trust] demo mode: agent "${agentId}" → score ${score} (${pass ? "PASS" : "BLOCK"})`);
    return {
      entityId: agentId,
      pass,
      score,
      threshold: trustThreshold,
      reason: pass ? undefined : "BELOW_THRESHOLD",
      checkedAt,
    };
  }

  let data: CommitSearchResult;
  try {
    const url = `${commitApiUrl}/api/business/search?q=${encodeURIComponent(agentId)}`;
    const response = await fetch(url, {
      headers: { "Accept": "application/json" },
      // 2.5s budget — content:beforeSave has 3s timeout in our config
      signal: AbortSignal.timeout(2500),
    });

    if (!response.ok) {
      console.warn(`[commit-trust] API returned ${response.status} for agent ${agentId}`);
      return {
        entityId: agentId,
        pass: true, // fail-open
        score: -1,
        threshold: trustThreshold,
        reason: "API_ERROR",
        checkedAt,
      };
    }

    data = await response.json() as CommitSearchResult;
  } catch (err) {
    console.warn(`[commit-trust] API unreachable:`, err);
    return {
      entityId: agentId,
      pass: true, // fail-open
      score: -1,
      threshold: trustThreshold,
      reason: "API_UNAVAILABLE",
      checkedAt,
    };
  }

  // Agent not found in Commit
  if (data.count === 0) {
    return {
      entityId: agentId,
      pass: !blockUnknownAgents,
      score: 0,
      threshold: trustThreshold,
      reason: "ENTITY_NOT_FOUND",
      checkedAt,
    };
  }

  // Use the best-matching result (first, by Commit's ranking)
  const entity = data.results[0];
  const score = entity.signals.overall;
  const pass = score >= trustThreshold;

  return {
    entityId: agentId,
    pass,
    score,
    threshold: trustThreshold,
    reason: pass ? undefined : "BELOW_THRESHOLD",
    checkedAt,
  };
}

/**
 * Submit a behavioral commitment event to Commit.
 *
 * This is a stub for the planned POST /v1/attestations endpoint.
 * In V1, we log the attestation locally and queue for future submission.
 */
export async function submitAttestation(
  commitApiUrl: string,
  event: {
    agentId: string;
    collection: string;
    action: "create" | "update" | "delete";
    contentId: string;
    siteUrl: string;
    trustScore: number;
    timestamp: string;
  }
): Promise<{ queued: boolean; attestationId?: string }> {
  try {
    const response = await fetch(`${commitApiUrl}/v1/attestations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(event),
      signal: AbortSignal.timeout(3000),
    });

    if (!response.ok) {
      console.warn(`[commit-trust] attestation submission failed (${response.status}):`, await response.text());
      return { queued: false };
    }

    const data = await response.json() as { ok: boolean; attestationId: string };
    return { queued: true, attestationId: data.attestationId };
  } catch (err) {
    console.warn(`[commit-trust] attestation submission error:`, err);
    return { queued: false };
  }
}

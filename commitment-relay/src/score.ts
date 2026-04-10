/**
 * Commitment scoring for the relay plugin.
 *
 * Mirrors the algorithm in commit-extension/src/commitment-store.ts
 * but adapted for server-side aggregate computation.
 *
 * Signals weighted by unfakeability:
 *   - x402 payments: highest weight (real cost, hardest to fake)
 *   - Return sessions: second highest (requires persistent intent)
 *   - Total time: moderate weight
 *   - Visit count: lowest weight (easiest to inflate)
 *   - World ID verification: multiplier (not additive — doesn't create fake engagement)
 */

/**
 * Compute a 0-100 commitment score from behavioral aggregate data.
 */
export function computeRelayScore(params: {
  visitCount: number;
  totalSeconds: number;
  sessions: number;
  paymentCount: number;
  humanVerified: boolean;
  verificationLevel?: "orb" | "device";
  firstSeenMs: number;
  lastSeenMs: number;
}): number {
  const {
    visitCount,
    totalSeconds,
    sessions,
    paymentCount,
    humanVerified,
    verificationLevel,
    firstSeenMs,
    lastSeenMs,
  } = params;

  // x402 payment score: max 40 points (1 payment = ~20, 3+ = 40)
  const paymentScore = Math.min(40, Math.log2(1 + paymentCount) * 20);

  // Session weight: log scale, max ~30 points
  const sessionScore = Math.min(30, Math.log2(1 + sessions) * 12);

  // Time weight: log scale, max ~15 points (30min = ~10, 5hr = ~15)
  const hours = totalSeconds / 3600;
  const timeScore = Math.min(15, Math.log2(1 + hours) * 6);

  // Visit frequency weight: max ~10 points
  const visitScore = Math.min(10, Math.log2(1 + visitCount) * 3);

  // Recency decay: full score if visited in last 7 days, decays over 90 days
  const daysSinceLast = (Date.now() - lastSeenMs) / (1000 * 60 * 60 * 24);
  const recencyFactor = daysSinceLast <= 7
    ? 1.0
    : Math.max(0.1, 1.0 - (daysSinceLast - 7) / 83);

  // Longevity bonus: max 5 points for long relationship
  const daysKnown = (lastSeenMs - firstSeenMs) / (1000 * 60 * 60 * 24);
  const longevityScore = Math.min(5, Math.log2(1 + daysKnown) * 1.5);

  const raw = (paymentScore + sessionScore + timeScore + visitScore + longevityScore) * recencyFactor;
  const base = Math.round(Math.min(100, Math.max(0, raw)));

  // World ID verification is a multiplier on reliability, not raw score.
  // Orb verification: treat score as 100% reliable (no discount)
  // Device verification: 85% reliable
  // Unverified: 60% reliable (bot risk)
  const reliabilityFactor = humanVerified
    ? (verificationLevel === "orb" ? 1.0 : 0.85)
    : 0.60;

  // Adjust final score by reliability — this makes verification meaningful
  // without creating fake engagement from verification alone.
  return Math.round(base * reliabilityFactor);
}

/**
 * Generate a human-readable summary of engagement signals.
 */
export function summarizeSignals(params: {
  verifiedHumans: number;
  orbVerifiedHumans: number;
  totalSessions: number;
  deepEngagements: number;
  paymentCount: number;
}): string {
  const { verifiedHumans, orbVerifiedHumans, totalSessions, deepEngagements, paymentCount } = params;

  const parts: string[] = [];

  if (paymentCount > 0) {
    parts.push(`${paymentCount} payment${paymentCount !== 1 ? "s" : ""}`);
  }

  if (orbVerifiedHumans > 0) {
    parts.push(`${orbVerifiedHumans} orb-verified human${orbVerifiedHumans !== 1 ? "s" : ""}`);
  } else if (verifiedHumans > 0) {
    parts.push(`${verifiedHumans} verified human${verifiedHumans !== 1 ? "s" : ""}`);
  }

  if (deepEngagements > 0) {
    parts.push(`${deepEngagements} returning reader${deepEngagements !== 1 ? "s" : ""}`);
  } else if (totalSessions > 0) {
    parts.push(`${totalSessions} session${totalSessions !== 1 ? "s" : ""}`);
  }

  if (parts.length === 0) {
    return "No engagement signals yet";
  }

  return parts.join(", ");
}

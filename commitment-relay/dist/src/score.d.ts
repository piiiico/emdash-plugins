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
export declare function computeRelayScore(params: {
    visitCount: number;
    totalSeconds: number;
    sessions: number;
    paymentCount: number;
    humanVerified: boolean;
    verificationLevel?: "orb" | "device";
    firstSeenMs: number;
    lastSeenMs: number;
}): number;
/**
 * Generate a human-readable summary of engagement signals.
 */
export declare function summarizeSignals(params: {
    verifiedHumans: number;
    orbVerifiedHumans: number;
    totalSessions: number;
    deepEngagements: number;
    paymentCount: number;
}): string;
//# sourceMappingURL=score.d.ts.map
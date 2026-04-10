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
/** Native-format entry point: createPlugin is the convention for trusted plugins */
export declare function createPlugin(): import("emdash").ResolvedPlugin<{
    commitments: {
        indexes: string[];
        uniqueIndexes: string[];
    };
    payments: {
        indexes: string[];
    };
}>;
export default createPlugin;
//# sourceMappingURL=sandbox-entry.d.ts.map
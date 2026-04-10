/**
 * Plugin Descriptor — runs at build time in Vite, imported in astro.config.mjs.
 *
 * The Commitment Relay plugin lets verified human readers contribute
 * their engagement patterns as behavioral commitment data.
 *
 * "N verified humans have returned to this site M times"
 * is a trust signal Commit uses to validate agent-generated content quality.
 *
 * Usage:
 *   // astro.config.mjs
 *   import { commitmentRelay } from "@commit-eco/commitment-relay/descriptor";
 *
 *   export default defineConfig({
 *     integrations: [
 *       emdash({
 *         plugins: [
 *           commitmentRelay({
 *             worldIdAppId: "app_your_app_id",
 *             worldIdAction: "commitment-relay",
 *             requireVerification: false, // unverified also contributes (lower weight)
 *             forwardToCommit: true,
 *           })
 *         ]
 *       })
 *     ]
 *   });
 */
import { DEFAULT_SETTINGS } from "./types.js";
export function commitmentRelay(options = {}) {
    const settings = { ...DEFAULT_SETTINGS, ...options };
    return {
        id: "@commit-eco/commitment-relay",
        version: "0.1.0",
        format: "native", // needs custom routes to receive browser data
        entrypoint: "@commit-eco/commitment-relay",
        adminEntry: "@commit-eco/commitment-relay/admin",
        capabilities: [
            "network:fetch:any", // forward aggregates to Commit API
        ],
        allowedHosts: [
            "developer.worldcoin.org", // World ID proof verification
            ...(settings.commitApiUrl ? [new URL(settings.commitApiUrl).hostname] : []),
        ],
        storage: {
            // Per-session engagement aggregates
            commitments: {
                indexes: ["sessionId", "nullifierHash", "humanVerified", "verificationLevel", "updatedAt"],
                uniqueIndexes: ["sessionId"],
            },
            // Logged x402 payment signals
            payments: {
                indexes: ["sessionId", "createdAt"],
            },
        },
        adminPages: [
            { path: "/relay-dashboard", label: "Commitment Relay", icon: "users" },
        ],
        adminWidgets: [
            { id: "relay-stats", title: "Human Engagement", size: "half" },
            { id: "relay-recent", title: "Recent Signals", size: "half" },
        ],
        options: settings,
    };
}
//# sourceMappingURL=descriptor.js.map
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
import type { RelaySettings } from "./types.js";
export type CommitmentRelayOptions = Partial<RelaySettings>;
export declare function commitmentRelay(options?: CommitmentRelayOptions): {
    id: string;
    version: string;
    format: "native";
    entrypoint: string;
    adminEntry: string;
    capabilities: string[];
    allowedHosts: string[];
    storage: {
        commitments: {
            indexes: string[];
            uniqueIndexes: string[];
        };
        payments: {
            indexes: string[];
        };
    };
    adminPages: {
        path: string;
        label: string;
        icon: string;
    }[];
    adminWidgets: {
        id: string;
        title: string;
        size: "half";
    }[];
    options: RelaySettings;
};
//# sourceMappingURL=descriptor.d.ts.map
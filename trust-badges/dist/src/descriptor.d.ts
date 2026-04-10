/**
 * Trust Badges Plugin Descriptor — runs at build time in Vite.
 *
 * Adds Commit trust badges for Norwegian businesses mentioned in published content.
 * Every reader sees inline trust signals without needing any browser extension.
 *
 * Usage in astro.config.mjs:
 *
 *   import { trustBadges } from "@commit-eco/emdash-trust-badges/descriptor";
 *
 *   export default defineConfig({
 *     integrations: [
 *       emdash({
 *         plugins: [
 *           trustBadges({
 *             commitApiUrl: "https://poc-backend.amdal-dev.workers.dev",
 *             minScoreForBadge: 20,
 *           })
 *         ]
 *       })
 *     ]
 *   });
 */
import type { BadgePluginSettings } from "./types.js";
export type TrustBadgeOptions = Partial<BadgePluginSettings>;
export declare function trustBadges(options?: TrustBadgeOptions): {
    id: string;
    version: string;
    format: "native";
    entrypoint: string;
    adminEntry: string;
    capabilities: string[];
    allowedHosts: string[];
    storage: {
        entityCache: {
            indexes: string[];
        };
    };
    clientScripts: {
        id: string;
        src: string;
        placement: "body-end";
        async: boolean;
        attributes: {
            "data-commit-api": string;
            "data-min-score": string;
            "data-selectors": string;
        };
    }[];
    adminPages: {
        path: string;
        label: string;
        icon: string;
    }[];
    adminWidgets: {
        id: string;
        title: string;
        size: "full";
    }[];
    options: {
        commitApiUrl: string;
        minScoreForBadge: number;
        clientSideInjection: boolean;
        contentSelectors: string;
    };
};
//# sourceMappingURL=descriptor.d.ts.map
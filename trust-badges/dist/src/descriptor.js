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
import { DEFAULT_BADGE_SETTINGS } from "./types.js";
export function trustBadges(options = {}) {
    const settings = { ...DEFAULT_BADGE_SETTINGS, ...options };
    return {
        id: "@commit-eco/emdash-trust-badges",
        version: "0.1.0",
        format: "native", // trusted plugin — needs custom routes + client script injection
        entrypoint: "@commit-eco/emdash-trust-badges",
        adminEntry: "@commit-eco/emdash-trust-badges/admin",
        capabilities: [
            "read:content",
            "network:fetch:any",
            "inject:client-script", // permission to inject badge-injector.js
        ],
        allowedHosts: [
            new URL(settings.commitApiUrl).hostname,
        ],
        storage: {
            // Per-content cached entity scores (refreshed on save)
            entityCache: {
                indexes: ["contentId", "collection", "cachedAt"],
            },
        },
        // Client script injected into every rendered page
        clientScripts: [
            {
                id: "commit-badge-injector",
                // Inlined at bottom of <body> — async, non-blocking
                src: "/@commit-eco/emdash-trust-badges/client/badge-injector.js",
                placement: "body-end",
                async: true,
                // Pass settings to client via data attribute on the script tag
                attributes: {
                    "data-commit-api": settings.commitApiUrl,
                    "data-min-score": String(settings.minScoreForBadge),
                    "data-selectors": settings.contentSelectors,
                },
            },
        ],
        adminPages: [
            { path: "/badge-dashboard", label: "Trust Badges", icon: "badge" },
        ],
        adminWidgets: [
            { id: "badge-overview", title: "Trust Badges", size: "full" },
        ],
        options: settings,
    };
}
//# sourceMappingURL=descriptor.js.map
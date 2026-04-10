// @ts-nocheck — emdash types are only available inside the CMS runtime
/**
 * Commit Trust Badges — EmDash Plugin
 *
 * Scans published content for Norwegian business entity names,
 * fetches trust signals from the Commit API, and serves badge data
 * to the browser client for inline rendering.
 *
 * Every reader sees trust signals without installing any extension.
 *
 * Architecture:
 *   1. content:afterSave → extract entities, prefetch + cache scores
 *   2. GET /trust-badges/search → batch badge data for client-side use
 *   3. badge-injector.js → browser script that wraps entity names with badges
 */
import { definePlugin } from "emdash";
import { extractEntityNames, stripHtml } from "./entity-extractor.js";
import { batchSearchEntities } from "./commit-api.js";
import { DEFAULT_BADGE_SETTINGS } from "./types.js";
export default definePlugin({
    id: "@commit-eco/emdash-trust-badges",
    version: "0.1.0",
    capabilities: ["read:content", "network:fetch:any", "inject:client-script"],
    storage: {
        entityCache: {
            indexes: ["contentId", "collection", "cachedAt"],
        },
    },
    admin: {
        entry: "@commit-eco/emdash-trust-badges/admin",
        settingsSchema: {
            commitApiUrl: {
                type: "string",
                label: "Commit API URL",
                default: DEFAULT_BADGE_SETTINGS.commitApiUrl,
                description: "Base URL for the Commit Trust API",
            },
            minScoreForBadge: {
                type: "number",
                label: "Minimum Badge Score",
                default: DEFAULT_BADGE_SETTINGS.minScoreForBadge,
                min: 0,
                max: 100,
                description: "Entities below this overall score get a grey/no badge (0 = show all)",
            },
            clientSideInjection: {
                type: "boolean",
                label: "Enable Client-Side Badges",
                default: DEFAULT_BADGE_SETTINGS.clientSideInjection,
                description: "Inject badge-injector.js into every rendered page",
            },
            contentSelectors: {
                type: "string",
                label: "Content Selectors",
                default: DEFAULT_BADGE_SETTINGS.contentSelectors,
                description: "CSS selectors for content areas to scan (comma-separated)",
            },
        },
        widgets: [
            { id: "badge-overview", title: "Trust Badges", size: "full" },
        ],
        pages: [
            { path: "/badge-dashboard", label: "Trust Badges", icon: "badge" },
        ],
    },
    hooks: {
        /**
         * After content is saved: extract entity names from body, pre-fetch trust scores,
         * and cache results in plugin storage for fast client retrieval.
         *
         * Runs LAST (priority: 950) — async, side-effect only, never blocks save.
         */
        "content:afterSave": {
            priority: 950,
            timeout: 15000, // 15s — batch API calls can take time
            errorPolicy: "continue",
            handler: async (event, ctx) => {
                const settings = {
                    ...DEFAULT_BADGE_SETTINGS,
                    ...ctx.settings,
                };
                // Extract plain text from content body
                const body = event.content?.body ?? event.content?.html ?? "";
                const title = event.content?.title ?? "";
                const text = stripHtml(String(body)) + " " + String(title);
                const entityNames = extractEntityNames(text);
                if (entityNames.length === 0)
                    return;
                const contentId = String(event.content?.id ?? "unknown");
                const collection = String(event.collection ?? "unknown");
                console.log(`[TrustBadges] ${contentId}: found ${entityNames.length} entities: ${entityNames.join(", ")}`);
                // Batch fetch trust data
                const badgeMap = await batchSearchEntities(settings.commitApiUrl, entityNames);
                // Persist to plugin storage (overwrites previous cache for this content)
                const cacheEntry = {
                    contentId,
                    collection,
                    entities: entityNames,
                    cachedAt: new Date().toISOString(),
                };
                await ctx.storage.entityCache.upsert({ id: `content:${contentId}`, ...cacheEntry });
                // Store individual entity badge data
                for (const [name, data] of badgeMap) {
                    if (data) {
                        const key = `entity:${name.toLowerCase().trim()}`;
                        await ctx.storage.entityCache.upsert({ id: key, ...data });
                    }
                }
                const found = [...badgeMap.values()].filter(Boolean).length;
                console.log(`[TrustBadges] ${contentId}: cached ${found}/${entityNames.length} entity badges`);
            },
        },
        /**
         * Clean up cached entity data when content is deleted.
         */
        "content:afterDelete": {
            priority: 900,
            timeout: 3000,
            errorPolicy: "continue",
            handler: async (event, ctx) => {
                const contentId = String(event.content?.id ?? "");
                if (!contentId)
                    return;
                await ctx.storage.entityCache.delete(`content:${contentId}`).catch(() => null);
            },
        },
    },
    routes: {
        /**
         * GET /trust-badges/search?q=Entity1,Entity2&q=Entity3
         *
         * Client-side badge injector calls this to batch-fetch trust data.
         * Returns cached data first; falls back to live API for cache misses.
         *
         * Query params:
         *   q=EntityName (repeat for multiple)
         *
         * Response: BadgeLookupResponse
         */
        "GET /trust-badges/search": async (req, ctx) => {
            const settings = {
                ...DEFAULT_BADGE_SETTINGS,
                ...ctx.settings,
            };
            const url = new URL(req.url);
            const rawQ = url.searchParams.getAll("q").flatMap((s) => s.split(","));
            const entityNames = [...new Set(rawQ.map((n) => n.trim()).filter((n) => n.length > 0))];
            if (entityNames.length === 0) {
                return Response.json({ results: {}, notFound: [], errors: [] });
            }
            if (entityNames.length > 20) {
                return Response.json({ error: "Max 20 entities per request" }, { status: 400 });
            }
            const results = {};
            const notFound = [];
            const errors = [];
            const cacheMisses = [];
            // 1. Check storage cache first
            for (const name of entityNames) {
                const key = `entity:${name.toLowerCase().trim()}`;
                try {
                    const cached = await ctx.storage.entityCache.get(key);
                    if (cached) {
                        results[name] = cached;
                    }
                    else {
                        cacheMisses.push(name);
                    }
                }
                catch {
                    cacheMisses.push(name);
                }
            }
            // 2. Live fetch for cache misses
            if (cacheMisses.length > 0) {
                const liveResults = await batchSearchEntities(settings.commitApiUrl, cacheMisses);
                for (const name of cacheMisses) {
                    const data = liveResults.get(name) ?? null;
                    results[name] = data;
                    if (data === null) {
                        notFound.push(name);
                    }
                    else {
                        // Populate cache for future requests
                        const key = `entity:${name.toLowerCase().trim()}`;
                        await ctx.storage.entityCache.upsert({ id: key, ...data }).catch(() => null);
                    }
                }
            }
            const response = { results, notFound, errors };
            return Response.json(response, {
                headers: {
                    "Cache-Control": "public, max-age=3600", // 1h client cache
                    "Access-Control-Allow-Origin": "*",
                },
            });
        },
        /**
         * GET /trust-badges/content/:id
         *
         * Returns cached entity list + badge data for a specific content item.
         * Useful for SSR rendering of badges without client-side JS.
         */
        "GET /trust-badges/content/:id": async (req, ctx) => {
            const url = new URL(req.url);
            const contentId = url.pathname.split("/").pop() ?? "";
            if (!contentId) {
                return Response.json({ error: "Content ID required" }, { status: 400 });
            }
            try {
                const cache = await ctx.storage.entityCache.get(`content:${contentId}`);
                if (!cache) {
                    return Response.json({ contentId, entities: [], results: {} });
                }
                // Fetch badge data for each entity
                const results = {};
                for (const name of cache.entities) {
                    const key = `entity:${name.toLowerCase().trim()}`;
                    const data = await ctx.storage.entityCache.get(key).catch(() => null);
                    results[name] = data;
                }
                return Response.json({
                    contentId,
                    entities: cache.entities,
                    results,
                    cachedAt: cache.cachedAt,
                });
            }
            catch {
                return Response.json({ error: "Internal error" }, { status: 500 });
            }
        },
    },
});
//# sourceMappingURL=plugin.js.map
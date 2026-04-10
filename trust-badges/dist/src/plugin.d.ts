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
declare const _default: import("emdash").ResolvedPlugin<{
    entityCache: {
        indexes: string[];
    };
}>;
export default _default;
//# sourceMappingURL=plugin.d.ts.map
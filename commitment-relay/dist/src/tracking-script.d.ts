/**
 * Client-side tracking script for the Commitment Relay plugin.
 *
 * This script is served by the plugin's /script.js route.
 * It is injected into EmDash site pages via the page:metadata hook or manually.
 *
 * Privacy design:
 * - All data is stored in localStorage until user opts in
 * - No cookies, no cross-origin tracking
 * - World ID opt-in gates contribution of data to the server
 * - The server receives behavioral aggregates, never PII
 *
 * Integrations:
 * - World ID: via IDKit widget (loaded on demand when user opts in)
 * - x402: detects successful payment events and logs them
 *
 * Usage:
 *   <script src="/_emdash/plugins/@commit-eco/commitment-relay/script.js"
 *           data-endpoint="/_emdash/plugins/@commit-eco/commitment-relay/event"
 *           data-world-id-app="app_xxx"
 *           data-world-id-action="commitment-relay">
 *   </script>
 */
/**
 * Returns the tracking script as a string (for serving via a route).
 * The script is self-contained and receives config via data attributes.
 */
export declare function getTrackingScript(): string;
/**
 * Social proof widget script — shows aggregate commitment stats.
 * Injected as a small badge/widget for site pages.
 */
export declare function getWidgetScript(): string;
//# sourceMappingURL=tracking-script.d.ts.map
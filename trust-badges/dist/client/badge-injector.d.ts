/**
 * Commit Trust Badge Injector
 *
 * Browser-side script injected by the EmDash Trust Badges plugin.
 * Scans rendered content for Norwegian business names, fetches trust data
 * from the plugin's REST API, and injects inline trust badges.
 *
 * No extension required — every reader sees trust signals automatically.
 *
 * Usage: included via EmDash plugin clientScripts, or manually:
 *   <script src="/@commit-eco/emdash-trust-badges/client/badge-injector.js"
 *           data-commit-api="https://poc-backend.amdal-dev.workers.dev"
 *           data-min-score="0"
 *           data-selectors="article, main, .prose"
 *           async></script>
 */
export {};
//# sourceMappingURL=badge-injector.d.ts.map
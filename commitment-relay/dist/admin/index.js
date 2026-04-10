/**
 * Admin UI — Commitment Relay
 *
 * Entry point for EmDash admin panel.
 *
 * Widgets:
 * - relay-stats (half): Human engagement stats with icons
 * - relay-recent (half): Table of recent engagement events
 *
 * Pages:
 * - /relay-dashboard: Full dashboard with stats, score distribution, settings link
 */
import { RelayStatsWidget } from "./RelayStats.js";
import { RecentSignalsWidget } from "./RecentSignals.js";
import { RelayDashboardPage } from "./RelayDashboard.js";
export { RelayStatsWidget } from "./RelayStats.js";
export { RecentSignalsWidget } from "./RecentSignals.js";
export { RelayDashboardPage } from "./RelayDashboard.js";
export default {
    widgets: {
        "relay-stats": RelayStatsWidget,
        "relay-recent": RecentSignalsWidget,
    },
    pages: {
        "/relay-dashboard": RelayDashboardPage,
    },
};
//# sourceMappingURL=index.js.map
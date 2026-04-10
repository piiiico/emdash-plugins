import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * RelayStats Widget — 'relay-stats'
 *
 * Displays aggregate human engagement signals from the commitment-relay plugin.
 * Shows: verifiedHumans, orbVerifiedHumans, totalSessions, deepEngagements, paymentCount
 */
import React from "react";
export function RelayStatsWidget() {
    const [stats, setStats] = React.useState(null);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState(null);
    React.useEffect(() => {
        const load = async () => {
            setLoading(true);
            setError(null);
            try {
                const res = await fetch("/_emdash/plugins/@commit-eco/commitment-relay/stats");
                if (!res.ok)
                    throw new Error(`HTTP ${res.status}`);
                const data = await res.json();
                setStats(data);
            }
            catch (e) {
                setError(e instanceof Error ? e.message : "Failed to load stats");
            }
            finally {
                setLoading(false);
            }
        };
        load();
    }, []);
    if (loading) {
        return _jsx("div", { style: styles.loading, children: "Loading engagement data..." });
    }
    if (error) {
        return (_jsxs("div", { style: styles.errorBox, children: [_jsxs("span", { children: ["\u26A0 ", error] }), _jsx("button", { style: styles.retryBtn, onClick: () => {
                        setLoading(true);
                        setError(null);
                        fetch("/_emdash/plugins/@commit-eco/commitment-relay/stats")
                            .then((r) => r.json())
                            .then((d) => setStats(d))
                            .catch((e) => setError(e.message))
                            .finally(() => setLoading(false));
                    }, children: "Retry" })] }));
    }
    if (!stats)
        return null;
    return (_jsxs("div", { style: styles.widget, children: [_jsxs("div", { style: styles.statGrid, children: [_jsx(StatCard, { icon: "\uD83D\uDC64", label: "Verified Humans", value: stats.verifiedHumans, color: "#0ea5e9" }), _jsx(StatCard, { icon: "\uD83D\uDD2E", label: "Orb Verified", value: stats.orbVerifiedHumans, color: "#8b5cf6" }), _jsx(StatCard, { icon: "\uD83D\uDD04", label: "Total Sessions", value: stats.totalSessions, color: "#16a34a" }), _jsx(StatCard, { icon: "\uD83D\uDC8E", label: "Deep Engagements", value: stats.deepEngagements, color: "#f59e0b" }), _jsx(StatCard, { icon: "\uD83D\uDCB3", label: "x402 Payments", value: stats.paymentCount, color: "#dc2626" })] }), stats.summary && (_jsx("p", { style: styles.summary, children: stats.summary })), _jsxs("div", { style: styles.footer, children: [_jsxs("span", { style: styles.hint, children: ["Updated: ", formatDate(stats.updatedAt)] }), _jsx("a", { href: "/_emdash/admin/plugins/@commit-eco/commitment-relay/relay-dashboard", style: styles.link, children: "View dashboard \u2192" })] })] }));
}
// ---- Sub-components ----
function StatCard({ icon, label, value, color, }) {
    return (_jsxs("div", { style: styles.statCard, children: [_jsx("div", { style: styles.statIcon, children: icon }), _jsx("div", { style: { ...styles.statValue, color }, children: value.toLocaleString() }), _jsx("div", { style: styles.statLabel, children: label })] }));
}
// ---- Helpers ----
function formatDate(iso) {
    try {
        return new Date(iso).toLocaleString();
    }
    catch {
        return iso;
    }
}
// ---- Styles ----
const styles = {
    loading: { color: "#6b7280", padding: 16, fontSize: 13 },
    errorBox: {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        background: "#fef2f2",
        border: "1px solid #fca5a5",
        borderRadius: 6,
        padding: "10px 14px",
        fontSize: 13,
        color: "#991b1b",
        gap: 12,
    },
    retryBtn: {
        background: "#dc2626",
        color: "#fff",
        border: "none",
        borderRadius: 4,
        padding: "4px 10px",
        fontSize: 12,
        cursor: "pointer",
    },
    widget: { padding: "4px 0" },
    statGrid: {
        display: "grid",
        gridTemplateColumns: "repeat(3, 1fr)",
        gap: 10,
        marginBottom: 12,
    },
    statCard: {
        textAlign: "center",
        padding: "10px 6px",
        background: "#f9fafb",
        borderRadius: 6,
        border: "1px solid #e5e7eb",
    },
    statIcon: { fontSize: 18, marginBottom: 4 },
    statValue: { fontSize: 22, fontWeight: 700, lineHeight: 1, marginBottom: 2 },
    statLabel: {
        fontSize: 10,
        color: "#6b7280",
        textTransform: "uppercase",
        letterSpacing: "0.04em",
        lineHeight: 1.3,
    },
    summary: {
        fontSize: 12,
        color: "#374151",
        margin: "0 0 10px",
        lineHeight: 1.5,
        padding: "8px 10px",
        background: "#f0fdf4",
        border: "1px solid #86efac",
        borderRadius: 6,
    },
    footer: {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        borderTop: "1px solid #f3f4f6",
        paddingTop: 8,
    },
    hint: { fontSize: 11, color: "#9ca3af" },
    link: { fontSize: 12, color: "#0ea5e9", textDecoration: "none" },
};
//# sourceMappingURL=RelayStats.js.map
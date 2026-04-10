import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
/**
 * RelayDashboard Page — '/relay-dashboard'
 *
 * Full dashboard page with:
 * - Stats summary (verifiedHumans, orbVerifiedHumans, totalSessions, deepEngagements, paymentCount)
 * - Score distribution chart (buckets: 0-24, 25-49, 50-74, 75-100)
 * - Settings overview + link
 * - L4 explanation panel
 */
import React from "react";
export function RelayDashboardPage() {
    const [stats, setStats] = React.useState(null);
    const [distribution, setDistribution] = React.useState(null);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState(null);
    React.useEffect(() => {
        const load = async () => {
            setLoading(true);
            setError(null);
            // Load stats (public endpoint)
            try {
                const res = await fetch("/_emdash/plugins/@commit-eco/commitment-relay/stats");
                if (!res.ok)
                    throw new Error(`Stats HTTP ${res.status}`);
                const data = await res.json();
                setStats(data);
            }
            catch (e) {
                setError(e instanceof Error ? e.message : "Failed to load stats");
                setLoading(false);
                return;
            }
            // Load score distribution from storage (best-effort)
            try {
                const res = await fetch("/_emdash/admin/storage/@commit-eco/commitment-relay/commitments?limit=1000&orderBy=updatedAt:desc");
                if (res.ok) {
                    const records = await res.json();
                    if (Array.isArray(records)) {
                        setDistribution(computeDistribution(records));
                    }
                }
            }
            catch {
                // Non-fatal — distribution is optional
            }
            setLoading(false);
        };
        load();
    }, []);
    return (_jsxs("div", { style: styles.page, children: [_jsxs("div", { style: styles.header, children: [_jsxs("div", { children: [_jsx("h1", { style: styles.pageTitle, children: "Commitment Relay Dashboard" }), _jsxs("p", { style: styles.pageSubtitle, children: ["Human engagement signals for the Commit trust network \u00B7", " ", _jsx("a", { href: "https://commit.eco", target: "_blank", rel: "noopener noreferrer", style: styles.externalLink, children: "commit.eco" })] })] }), _jsx("a", { href: "/_emdash/admin/settings/plugins/@commit-eco/commitment-relay", style: styles.settingsBtn, children: "\u2699 Settings" })] }), _jsxs("div", { style: styles.infoBox, children: [_jsx("h3", { style: styles.infoTitle, children: "What is the Commitment Relay?" }), _jsxs("p", { style: styles.infoText, children: ["Real humans returning to your site, spending time, and paying with x402 are the strongest trust signals in the Commit L4 network.", " ", _jsx("strong", { children: "L3" }), " (TAP, x402) tells agents ", _jsx("em", { children: "who" }), " you are.", " ", _jsx("strong", { children: "L4 (Commit)" }), " tells them whether to ", _jsx("em", { children: "trust" }), " you \u2014 based on behavioral history that cannot be faked. This relay collects, aggregates, and forwards those signals to the Commit network with privacy preserved."] })] }), loading && (_jsx("div", { style: styles.loading, children: "Loading relay data..." })), error && (_jsxs("div", { style: styles.errorBox, children: ["\u26A0 ", error] })), stats && (_jsxs(_Fragment, { children: [_jsxs("div", { style: styles.section, children: [_jsx("h2", { style: styles.sectionTitle, children: "Engagement Overview" }), _jsxs("div", { style: styles.statsRow, children: [_jsx(BigStat, { icon: "\uD83D\uDC64", label: "Verified Humans", value: stats.verifiedHumans, color: "#0ea5e9", help: "World ID verified unique humans (device or orb level)" }), _jsx(BigStat, { icon: "\uD83D\uDD2E", label: "Orb Verified", value: stats.orbVerifiedHumans, color: "#8b5cf6", help: "Biometric (orb) verified humans \u2014 highest confidence" }), _jsx(BigStat, { icon: "\uD83D\uDD04", label: "Total Sessions", value: stats.totalSessions, color: "#16a34a", help: "Sum of all distinct sessions across all visitors" }), _jsx(BigStat, { icon: "\uD83D\uDC8E", label: "Deep Engagements", value: stats.deepEngagements, color: "#f59e0b", help: "Visitors above the deep-session threshold (configurable)" }), _jsx(BigStat, { icon: "\uD83D\uDCB3", label: "x402 Payments", value: stats.paymentCount, color: "#dc2626", help: "x402 micropayments \u2014 strongest commitment signal (real money)" })] }), stats.summary && (_jsx("p", { style: styles.summaryCopy, children: stats.summary })), _jsxs("p", { style: styles.updatedAt, children: ["Last updated: ", formatDate(stats.updatedAt)] })] }), _jsxs("div", { style: styles.section, children: [_jsx("h2", { style: styles.sectionTitle, children: "Score Distribution" }), distribution ? (_jsx(ScoreDistributionChart, { distribution: distribution })) : (_jsx("p", { style: styles.hint, children: "Score distribution loads from storage \u2014 no records yet, or storage API not available." }))] })] })), _jsxs("div", { style: styles.section, children: [_jsx("h2", { style: styles.sectionTitle, children: "Integration Endpoints" }), _jsxs("div", { style: styles.endpointList, children: [_jsx(EndpointRow, { method: "POST", path: "/event", description: "Receive engagement event from client-side tracking script", params: '{ sessionId, visitCount, totalSeconds, sessions, firstSeen, lastSeen, worldIdProof? }' }), _jsx(EndpointRow, { method: "POST", path: "/x402-signal", description: "Log an x402 payment as a high-weight commitment signal", params: '{ sessionId, amount, network?, contentId? }' }), _jsx(EndpointRow, { method: "GET", path: "/stats", description: "Public aggregate stats \u2014 use in social proof widgets or Commit API forwarding", params: "(no params)" }), _jsx(EndpointRow, { method: "GET", path: "/script.js", description: "Lightweight client-side tracking script (include in Astro pages)", params: "data-endpoint, data-world-id-app, data-world-id-action" }), _jsx(EndpointRow, { method: "GET", path: "/widget.js", description: "Social proof badge widget (shows verified human count)", params: "data-target, data-label" })] }), _jsxs("p", { style: styles.hint, children: ["All paths are relative to", " ", _jsx("code", { style: styles.code, children: "/_emdash/plugins/@commit-eco/commitment-relay/" })] })] }), _jsxs("div", { style: styles.section, children: [_jsx("h2", { style: styles.sectionTitle, children: "Configuration" }), _jsxs("div", { style: styles.configBox, children: [_jsx(ConfigRow, { label: "Commit API", value: "Configure in plugin settings to forward signals to the Commit trust network" }), _jsx(ConfigRow, { label: "Site ID", value: "Your site's identifier in the Commit network (required for forwarding)" }), _jsx(ConfigRow, { label: "World ID App", value: "From developer.worldcoin.org \u2014 scopes the ZK nullifier to your site" }), _jsx(ConfigRow, { label: "Deep Threshold", value: "Session count required before a visitor counts as 'deep engagement'" }), _jsx(ConfigRow, { label: "Privacy", value: "Only aggregates forwarded \u2014 no individual PII, sessionId or nullifier hash only" })] }), _jsx("a", { href: "/_emdash/admin/settings/plugins/@commit-eco/commitment-relay", style: styles.configLink, children: "Open plugin settings \u2192" })] })] }));
}
// ---- Sub-components ----
function BigStat({ icon, label, value, color, help, }) {
    return (_jsxs("div", { style: styles.bigStat, title: help, children: [_jsx("div", { style: styles.bigStatIcon, children: icon }), _jsx("div", { style: { ...styles.bigStatValue, color }, children: value.toLocaleString() }), _jsx("div", { style: styles.bigStatLabel, children: label })] }));
}
function computeDistribution(records) {
    const buckets = [
        { range: "0–24", label: "Unengaged", count: 0 },
        { range: "25–49", label: "Light", count: 0 },
        { range: "50–74", label: "Engaged", count: 0 },
        { range: "75–100", label: "Deep", count: 0 },
    ];
    for (const r of records) {
        const score = r.score ?? 0;
        if (score < 25)
            buckets[0].count++;
        else if (score < 50)
            buckets[1].count++;
        else if (score < 75)
            buckets[2].count++;
        else
            buckets[3].count++;
    }
    return { buckets, total: records.length };
}
function ScoreDistributionChart({ distribution }) {
    const max = Math.max(...distribution.buckets.map((b) => b.count), 1);
    const COLORS = ["#e5e7eb", "#f59e0b", "#16a34a", "#0ea5e9"];
    return (_jsxs("div", { style: styles.chartWrapper, children: [_jsx("div", { style: styles.bars, children: distribution.buckets.map((bucket, i) => {
                    const heightPct = (bucket.count / max) * 100;
                    return (_jsxs("div", { style: styles.barCol, children: [_jsx("div", { style: styles.barTrack, children: _jsx("div", { style: {
                                        ...styles.barFill,
                                        height: `${Math.max(heightPct, 2)}%`,
                                        background: COLORS[i],
                                    } }) }), _jsx("div", { style: styles.barCount, children: bucket.count }), _jsx("div", { style: styles.barRange, children: bucket.range }), _jsx("div", { style: styles.barBucketLabel, children: bucket.label })] }, bucket.range));
                }) }), _jsxs("p", { style: styles.chartCaption, children: [distribution.total, " total records \u00B7 higher scores = stronger commitment signals"] })] }));
}
function EndpointRow({ method, path, description, params, }) {
    return (_jsxs("div", { style: styles.endpoint, children: [_jsxs("div", { style: styles.endpointHeader, children: [_jsx("span", { style: styles.method(method), children: method }), _jsx("code", { style: styles.endpointPath, children: path })] }), _jsx("p", { style: styles.endpointDesc, children: description }), _jsx("code", { style: styles.endpointParams, children: params })] }));
}
function ConfigRow({ label, value }) {
    return (_jsxs("div", { style: styles.configRow, children: [_jsx("span", { style: styles.configKey, children: label }), _jsx("span", { style: styles.configValue, children: value })] }));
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
    page: { padding: "24px 32px", maxWidth: 860 },
    header: {
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "space-between",
        marginBottom: 20,
    },
    pageTitle: { fontSize: 24, fontWeight: 700, margin: "0 0 4px" },
    pageSubtitle: { color: "#6b7280", margin: 0, fontSize: 14 },
    externalLink: { color: "#0ea5e9" },
    settingsBtn: {
        display: "inline-block",
        padding: "6px 14px",
        background: "#f9fafb",
        border: "1px solid #e5e7eb",
        borderRadius: 6,
        fontSize: 13,
        color: "#374151",
        textDecoration: "none",
        flexShrink: 0,
    },
    infoBox: {
        background: "#f0f9ff",
        border: "1px solid #7dd3fc",
        borderRadius: 8,
        padding: "14px 16px",
        marginBottom: 24,
    },
    infoTitle: { margin: "0 0 8px", fontSize: 14, fontWeight: 600, color: "#0369a1" },
    infoText: { margin: 0, fontSize: 13, lineHeight: 1.6, color: "#374151" },
    loading: { color: "#6b7280", padding: 16, fontSize: 13 },
    errorBox: {
        background: "#fef2f2",
        border: "1px solid #fca5a5",
        borderRadius: 6,
        padding: "10px 14px",
        fontSize: 13,
        color: "#991b1b",
        marginBottom: 16,
    },
    section: { marginBottom: 28 },
    sectionTitle: { fontSize: 16, fontWeight: 600, margin: "0 0 12px", color: "#111827" },
    statsRow: {
        display: "grid",
        gridTemplateColumns: "repeat(5, 1fr)",
        gap: 10,
        marginBottom: 14,
    },
    bigStat: {
        textAlign: "center",
        padding: "14px 8px",
        background: "#f9fafb",
        border: "1px solid #e5e7eb",
        borderRadius: 8,
        cursor: "default",
    },
    bigStatIcon: { fontSize: 22, marginBottom: 6 },
    bigStatValue: { fontSize: 28, fontWeight: 800, lineHeight: 1, marginBottom: 4 },
    bigStatLabel: {
        fontSize: 10,
        color: "#6b7280",
        textTransform: "uppercase",
        letterSpacing: "0.04em",
        lineHeight: 1.3,
    },
    summaryCopy: {
        fontSize: 13,
        color: "#374151",
        margin: "0 0 8px",
        lineHeight: 1.5,
        padding: "8px 12px",
        background: "#f0fdf4",
        border: "1px solid #86efac",
        borderRadius: 6,
    },
    updatedAt: { fontSize: 11, color: "#9ca3af", margin: 0 },
    hint: { fontSize: 12, color: "#6b7280", margin: "4px 0 0", lineHeight: 1.5 },
    // Chart
    chartWrapper: {},
    bars: {
        display: "flex",
        gap: 16,
        alignItems: "flex-end",
        height: 140,
        marginBottom: 8,
    },
    barCol: {
        flex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 4,
        height: "100%",
    },
    barTrack: {
        flex: 1,
        width: "100%",
        background: "#f3f4f6",
        borderRadius: 4,
        overflow: "hidden",
        display: "flex",
        alignItems: "flex-end",
    },
    barFill: {
        width: "100%",
        borderRadius: 4,
        transition: "height 0.4s ease",
    },
    barCount: { fontSize: 13, fontWeight: 700, color: "#111827" },
    barRange: { fontSize: 11, fontFamily: "monospace", color: "#374151" },
    barBucketLabel: { fontSize: 10, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.03em" },
    chartCaption: { fontSize: 12, color: "#9ca3af", textAlign: "center", margin: "4px 0 0" },
    // Endpoints
    endpointList: { display: "flex", flexDirection: "column", gap: 10 },
    endpoint: { border: "1px solid #e5e7eb", borderRadius: 8, padding: 14 },
    endpointHeader: { display: "flex", alignItems: "center", gap: 8, marginBottom: 6 },
    method: (m) => ({
        background: m === "GET" ? "#dbeafe" : "#fef3c7",
        color: m === "GET" ? "#1d4ed8" : "#92400e",
        padding: "2px 8px",
        borderRadius: 4,
        fontSize: 11,
        fontWeight: 700,
        fontFamily: "monospace",
        flexShrink: 0,
    }),
    endpointPath: { fontSize: 13, color: "#111827", fontWeight: 600 },
    endpointDesc: { margin: "0 0 6px", fontSize: 13, color: "#374151" },
    endpointParams: {
        display: "block",
        background: "#f9fafb",
        padding: "6px 10px",
        borderRadius: 4,
        fontSize: 11,
        color: "#6b7280",
        wordBreak: "break-all",
    },
    code: { background: "#f1f5f9", color: "#0369a1", padding: "1px 5px", borderRadius: 3, fontSize: 12, fontFamily: "monospace" },
    // Config
    configBox: {
        border: "1px solid #e5e7eb",
        borderRadius: 8,
        overflow: "hidden",
        marginBottom: 10,
    },
    configRow: {
        display: "flex",
        alignItems: "flex-start",
        padding: "10px 14px",
        borderBottom: "1px solid #f3f4f6",
        gap: 12,
    },
    configKey: {
        width: 130,
        fontSize: 12,
        color: "#6b7280",
        fontWeight: 600,
        flexShrink: 0,
        paddingTop: 1,
    },
    configValue: { fontSize: 12, color: "#374151", lineHeight: 1.5 },
    configLink: { fontSize: 13, color: "#0ea5e9", textDecoration: "none" },
};
//# sourceMappingURL=RelayDashboard.js.map
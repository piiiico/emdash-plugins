import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
/**
 * Admin UI — Publisher Trust Profile
 *
 * One widget:
 * - publisher-trust-overview (half-size): score, 4 signal bars, recompute button
 *
 * One page:
 * - /publisher-profile: full profile view with metrics table, signals, snapshot history
 *
 * Note: This is a minimal React UI for EmDash admin. EmDash admin
 * components are injected via the adminEntry path in the plugin manifest.
 */
import React from "react";
// ---- Publisher Trust Overview Widget ----
export function PublisherTrustOverviewWidget() {
    const [profile, setProfile] = React.useState(null);
    const [loading, setLoading] = React.useState(true);
    const [recomputing, setRecomputing] = React.useState(false);
    const [error, setError] = React.useState(null);
    const fetchProfile = React.useCallback(async (refresh = false) => {
        setLoading(true);
        setError(null);
        try {
            const url = refresh ? "/trust-profile?refresh=1" : "/trust-profile";
            const res = await fetch(url);
            if (!res.ok)
                throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            setProfile(data);
        }
        catch (e) {
            setError(e instanceof Error ? e.message : "Failed to load");
        }
        finally {
            setLoading(false);
            setRecomputing(false);
        }
    }, []);
    React.useEffect(() => {
        fetchProfile(false);
    }, [fetchProfile]);
    const handleRecompute = () => {
        setRecomputing(true);
        fetchProfile(true);
    };
    if (loading && !recomputing) {
        return _jsx("div", { style: styles.loading, children: "Loading publisher profile..." });
    }
    if (error) {
        return (_jsxs("div", { style: styles.errorBox, children: [_jsxs("span", { children: ["\u26A0 ", error] }), _jsx("button", { style: styles.retryBtn, onClick: () => fetchProfile(false), children: "Retry" })] }));
    }
    const score = profile?.overallScore ?? 0;
    const signals = profile?.signals;
    return (_jsxs("div", { style: styles.widget, children: [_jsxs("div", { style: styles.scoreRow, children: [_jsx("span", { style: { ...styles.bigScore, color: scoreColor(score) }, children: score }), _jsx("span", { style: styles.scoreDenom, children: "/100" }), _jsx("span", { style: styles.scoreLabel, children: "Publisher Trust Score" })] }), signals && (_jsx("div", { style: styles.signalList, children: SIGNAL_ORDER.map((key) => {
                    const sig = signals[key];
                    return (_jsx(SignalBar, { signal: sig }, key));
                }) })), profile?.summary && (_jsx("p", { style: styles.summary, children: profile.summary })), _jsxs("div", { style: styles.widgetFooter, children: [profile?.computedAt && (_jsxs("span", { style: styles.hint, children: ["Last computed: ", formatDate(profile.computedAt)] })), _jsx("button", { style: { ...styles.recomputeBtn, opacity: recomputing ? 0.6 : 1 }, onClick: handleRecompute, disabled: recomputing, children: recomputing ? "Recomputing..." : "Recompute now" })] })] }));
}
// ---- Publisher Profile Page ----
export function PublisherProfilePage() {
    const [profile, setProfile] = React.useState(null);
    const [snapshots, setSnapshots] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState(null);
    React.useEffect(() => {
        const load = async () => {
            setLoading(true);
            try {
                const res = await fetch("/trust-profile");
                if (!res.ok)
                    throw new Error(`HTTP ${res.status}`);
                const data = await res.json();
                setProfile(data);
                // Snapshot history would come from storage — stub for now
                setSnapshots([]);
            }
            catch (e) {
                setError(e instanceof Error ? e.message : "Failed to load");
            }
            finally {
                setLoading(false);
            }
        };
        load();
    }, []);
    return (_jsxs("div", { style: styles.page, children: [_jsx("h1", { style: styles.pageTitle, children: "Publisher Trust Profile" }), _jsxs("p", { style: styles.pageSubtitle, children: ["Your site's behavioral commitment track record \u00B7", " ", _jsx("a", { href: "https://commit.eco", target: "_blank", rel: "noopener noreferrer", children: "commit.eco" })] }), _jsxs("div", { style: styles.infoBox, children: [_jsx("h3", { style: { margin: "0 0 8px", fontSize: 14, fontWeight: 600 }, children: "What is a Publisher Trust Profile?" }), _jsxs("p", { style: { margin: 0, fontSize: 13, lineHeight: 1.6 }, children: ["Your publishing history IS a commitment signal. Consistent output over time, maintained content, and long-term presence are skin-in-the-game metrics that AI agents can use to assess source reliability. This profile is machine-readable and available at", " ", _jsx("code", { style: styles.inlineCode, children: "/trust-profile" }), "."] })] }), loading && (_jsx("div", { style: styles.loading, children: "Loading profile data..." })), error && (_jsxs("div", { style: styles.errorBox, children: ["\u26A0 ", error, " \u2014 make sure the plugin is active and has indexed content."] })), profile && (_jsxs(_Fragment, { children: [_jsx("div", { style: styles.section, children: _jsxs("div", { style: styles.scoreHero, children: [_jsx("span", { style: { ...styles.heroScore, color: scoreColor(profile.overallScore) }, children: profile.overallScore }), _jsxs("div", { style: styles.heroMeta, children: [_jsx("div", { style: styles.heroLabel, children: "Overall Trust Score" }), _jsx("div", { style: styles.heroSummary, children: profile.summary })] })] }) }), _jsxs("div", { style: styles.section, children: [_jsx("h2", { style: styles.sectionTitle, children: "Publishing Metrics" }), _jsx(MetricsTable, { metrics: profile.metrics })] }), _jsxs("div", { style: styles.section, children: [_jsx("h2", { style: styles.sectionTitle, children: "Commitment Signals" }), _jsx("div", { style: styles.signalCards, children: SIGNAL_ORDER.map((key) => {
                                    const sig = profile.signals[key];
                                    return _jsx(SignalCard, { signal: sig }, key);
                                }) })] }), _jsxs("div", { style: styles.section, children: [_jsx("h2", { style: styles.sectionTitle, children: "Score History" }), snapshots.length > 1 ? (_jsx(SnapshotHistory, { snapshots: snapshots })) : (_jsx("p", { style: styles.hint, children: "Only one snapshot exists. History appears after the profile is recomputed multiple times (triggered automatically on content saves)." }))] }), _jsxs("div", { style: styles.section, children: [_jsx("h2", { style: styles.sectionTitle, children: "Configuration" }), _jsxs("div", { style: styles.configBox, children: [_jsxs("div", { style: styles.configRow, children: [_jsx("span", { style: styles.configKey, children: "Profile endpoint" }), _jsx("code", { style: styles.configValue, children: "/trust-profile" })] }), _jsxs("div", { style: styles.configRow, children: [_jsx("span", { style: styles.configKey, children: "Summary endpoint" }), _jsx("code", { style: styles.configValue, children: "/trust-profile/summary" })] }), _jsxs("div", { style: styles.configRow, children: [_jsx("span", { style: styles.configKey, children: "Publisher ID" }), _jsx("code", { style: styles.configValue, children: profile.publisherId || "(not set)" })] }), _jsxs("div", { style: styles.configRow, children: [_jsx("span", { style: styles.configKey, children: "Computed at" }), _jsx("span", { style: styles.configValue, children: formatDate(profile.computedAt) })] })] }), _jsxs("p", { style: styles.hint, children: ["Agents query", " ", _jsx("a", { href: "/trust-profile", target: "_blank", rel: "noopener noreferrer", children: "/trust-profile" }), " ", "for the machine-readable JSON. Change the endpoint path in plugin settings."] })] })] }))] }));
}
// ---- Sub-components ----
const SIGNAL_ORDER = ["temporal", "consistency", "longevity", "scale"];
function SignalBar({ signal }) {
    return (_jsxs("div", { style: styles.signalBarRow, children: [_jsx("div", { style: styles.signalBarLabel, children: signal.label }), _jsx("div", { style: styles.signalBarTrack, children: _jsx("div", { style: styles.signalBarFill(signal.score) }) }), _jsx("div", { style: { ...styles.signalBarScore, color: scoreColor(signal.score) }, children: signal.score })] }));
}
function SignalCard({ signal }) {
    return (_jsxs("div", { style: styles.signalCard, children: [_jsxs("div", { style: styles.signalCardHeader, children: [_jsx("span", { style: { ...styles.signalCardScore, color: scoreColor(signal.score) }, children: signal.score }), _jsx("span", { style: styles.signalCardLabel, children: signal.label }), _jsxs("span", { style: styles.signalCardWeight, children: ["weight ", signal.weight, "\u00D7"] })] }), _jsx("div", { style: styles.signalBarTrack, children: _jsx("div", { style: styles.signalBarFill(signal.score) }) }), _jsx("p", { style: styles.signalCardExplanation, children: signal.explanation })] }));
}
function MetricsTable({ metrics }) {
    const rows = [
        ["Total articles", String(metrics.totalArticles)],
        ["Years publishing", metrics.yearsPublishing.toFixed(1)],
        ["Consistency score", `${metrics.consistencyScore}/100`],
        ["Average content age", `${Math.round(metrics.avgContentAgeDays)} days`],
        ["Update ratio", `${Math.round(metrics.updateRatio * 100)}%`],
        ["First published", metrics.firstPublishedAt ? formatDate(metrics.firstPublishedAt) : "—"],
        ["Most recent", metrics.lastPublishedAt ? formatDate(metrics.lastPublishedAt) : "—"],
    ];
    return (_jsx("table", { style: styles.table, children: _jsx("tbody", { children: rows.map(([label, value]) => (_jsxs("tr", { children: [_jsx("td", { style: styles.tableLabel, children: label }), _jsx("td", { style: styles.tableValue, children: value })] }, label))) }) }));
}
function SnapshotHistory({ snapshots }) {
    return (_jsxs("table", { style: styles.table, children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { style: styles.tableLabel, children: "Computed at" }), _jsx("th", { style: styles.tableLabel, children: "Score" }), _jsx("th", { style: styles.tableLabel, children: "Articles" })] }) }), _jsx("tbody", { children: snapshots.map((snap) => (_jsxs("tr", { children: [_jsx("td", { style: styles.tableValue, children: formatDate(snap.computedAt) }), _jsx("td", { style: { ...styles.tableValue, color: scoreColor(snap.profile.overallScore), fontWeight: 600 }, children: snap.profile.overallScore }), _jsx("td", { style: styles.tableValue, children: snap.profile.metrics.totalArticles })] }, snap.id))) })] }));
}
// ---- Helpers ----
function scoreColor(score) {
    if (score >= 80)
        return "#16a34a";
    if (score >= 50)
        return "#f59e0b";
    return "#dc2626";
}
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
    scoreRow: { display: "flex", alignItems: "baseline", gap: 4, marginBottom: 12 },
    bigScore: { fontSize: 36, fontWeight: 800, lineHeight: 1 },
    scoreDenom: { fontSize: 16, color: "#6b7280", marginRight: 8 },
    scoreLabel: { fontSize: 12, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.05em" },
    signalList: { display: "flex", flexDirection: "column", gap: 6, marginBottom: 10 },
    signalBarRow: { display: "flex", alignItems: "center", gap: 8 },
    signalBarLabel: { width: 90, fontSize: 11, color: "#374151", flexShrink: 0 },
    signalBarTrack: { flex: 1, height: 6, background: "#e5e7eb", borderRadius: 3, overflow: "hidden" },
    signalBarFill: (score) => ({
        height: "100%",
        width: `${score}%`,
        background: score >= 80 ? "#16a34a" : score >= 50 ? "#f59e0b" : "#dc2626",
        borderRadius: 3,
        transition: "width 0.3s ease",
    }),
    signalBarScore: { width: 28, textAlign: "right", fontSize: 12, fontWeight: 600, flexShrink: 0 },
    summary: { fontSize: 12, color: "#374151", margin: "8px 0 10px", lineHeight: 1.5 },
    widgetFooter: {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        borderTop: "1px solid #f3f4f6",
        paddingTop: 8,
        marginTop: 4,
    },
    hint: { fontSize: 12, color: "#6b7280", margin: "4px 0 0" },
    recomputeBtn: {
        background: "#0ea5e9",
        color: "#fff",
        border: "none",
        borderRadius: 4,
        padding: "4px 10px",
        fontSize: 12,
        cursor: "pointer",
        transition: "opacity 0.2s",
    },
    // Page styles
    page: { padding: "24px 32px", maxWidth: 800 },
    pageTitle: { fontSize: 24, fontWeight: 700, margin: "0 0 4px" },
    pageSubtitle: { color: "#6b7280", margin: "0 0 24px", fontSize: 14 },
    infoBox: {
        background: "#f0f9ff",
        border: "1px solid #7dd3fc",
        borderRadius: 8,
        padding: 16,
        marginBottom: 24,
    },
    inlineCode: { background: "#e0f2fe", color: "#0369a1", padding: "1px 5px", borderRadius: 3, fontSize: 12 },
    section: { marginBottom: 28 },
    sectionTitle: { fontSize: 16, fontWeight: 600, margin: "0 0 12px", color: "#111827" },
    scoreHero: { display: "flex", alignItems: "center", gap: 20 },
    heroScore: { fontSize: 56, fontWeight: 800, lineHeight: 1 },
    heroMeta: { flex: 1 },
    heroLabel: { fontSize: 13, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 4 },
    heroSummary: { fontSize: 14, color: "#374151", lineHeight: 1.6 },
    signalCards: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 },
    signalCard: {
        border: "1px solid #e5e7eb",
        borderRadius: 8,
        padding: 14,
    },
    signalCardHeader: { display: "flex", alignItems: "baseline", gap: 6, marginBottom: 8 },
    signalCardScore: { fontSize: 22, fontWeight: 700, lineHeight: 1 },
    signalCardLabel: { fontSize: 13, fontWeight: 600, color: "#111827", flex: 1 },
    signalCardWeight: { fontSize: 11, color: "#9ca3af" },
    signalCardExplanation: { fontSize: 12, color: "#6b7280", margin: "8px 0 0", lineHeight: 1.5 },
    table: { width: "100%", borderCollapse: "collapse", fontSize: 13 },
    tableLabel: { padding: "8px 12px", color: "#6b7280", fontWeight: 500, borderBottom: "1px solid #f3f4f6", textAlign: "left", width: "40%" },
    tableValue: { padding: "8px 12px", color: "#111827", borderBottom: "1px solid #f3f4f6", fontFamily: "monospace", textAlign: "left" },
    configBox: { border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden", marginBottom: 8 },
    configRow: { display: "flex", alignItems: "center", padding: "10px 14px", borderBottom: "1px solid #f3f4f6" },
    configKey: { width: 160, fontSize: 12, color: "#6b7280", fontWeight: 500, flexShrink: 0 },
    configValue: { fontSize: 12, fontFamily: "monospace", color: "#111827" },
};
// ---- Default Export (admin entry) ----
export default {
    widgets: {
        "publisher-trust-overview": PublisherTrustOverviewWidget,
    },
    pages: {
        "/publisher-profile": PublisherProfilePage,
    },
};
//# sourceMappingURL=index.js.map
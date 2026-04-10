import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * RecentSignals Widget — 'relay-recent'
 *
 * Table of most recent engagement events:
 * sessionId (truncated), score, humanVerified badge, updatedAt
 *
 * Fetches from the plugin's storage via EmDash admin API.
 * Falls back to empty state when no data is available.
 */
import React from "react";
/** Top-N recent records to show in the widget */
const WIDGET_LIMIT = 8;
export function RecentSignalsWidget() {
    const [records, setRecords] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState(null);
    React.useEffect(() => {
        const load = async () => {
            setLoading(true);
            setError(null);
            try {
                // Admin storage proxy — EmDash exposes plugin storage via admin API
                const res = await fetch(`/_emdash/admin/storage/@commit-eco/commitment-relay/commitments?limit=${WIDGET_LIMIT}&orderBy=updatedAt:desc`);
                if (!res.ok)
                    throw new Error(`HTTP ${res.status}`);
                const data = await res.json();
                setRecords(Array.isArray(data) ? data : []);
            }
            catch {
                // If admin storage API isn't available, show empty state without error
                setRecords([]);
            }
            finally {
                setLoading(false);
            }
        };
        load();
    }, []);
    if (loading) {
        return _jsx("div", { style: styles.loading, children: "Loading recent signals..." });
    }
    if (error) {
        return (_jsxs("div", { style: styles.errorBox, children: ["\u26A0 ", error] }));
    }
    if (records.length === 0) {
        return (_jsxs("div", { style: styles.emptyState, children: [_jsx("div", { style: styles.emptyIcon, children: "\uD83D\uDCE1" }), _jsx("p", { style: styles.emptyText, children: "No engagement signals yet" }), _jsx("p", { style: styles.emptyHint, children: "Signals appear after visitors interact with pages that include the commitment-relay tracking script." })] }));
    }
    return (_jsxs("div", { style: styles.widget, children: [_jsxs("table", { style: styles.table, children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { style: styles.th, children: "Session" }), _jsx("th", { style: styles.th, children: "Score" }), _jsx("th", { style: styles.th, children: "Status" }), _jsx("th", { style: styles.th, children: "Updated" })] }) }), _jsx("tbody", { children: records.map((record, i) => (_jsx(SignalRow, { record: record }, record.id ?? i))) })] }), _jsx("div", { style: styles.footer, children: _jsx("a", { href: "/_emdash/admin/plugins/@commit-eco/commitment-relay/relay-dashboard", style: styles.link, children: "View all signals \u2192" }) })] }));
}
// ---- Sub-components ----
function SignalRow({ record }) {
    const sessionDisplay = record.sessionId.length > 12
        ? `${record.sessionId.slice(0, 8)}…${record.sessionId.slice(-4)}`
        : record.sessionId;
    return (_jsxs("tr", { style: styles.row, children: [_jsxs("td", { style: styles.tdSession, children: [_jsx("code", { style: styles.sessionId, children: sessionDisplay }), record.nullifierHash && (_jsx("span", { style: styles.nullifierBadge, title: "World ID nullifier", children: "\uD83C\uDF0D" }))] }), _jsx("td", { style: styles.tdScore, children: _jsx(ScoreBadge, { score: record.score }) }), _jsx("td", { style: styles.tdVerified, children: _jsx(VerificationBadge, { humanVerified: record.humanVerified, verificationLevel: record.verificationLevel, paymentCount: record.paymentCount }) }), _jsx("td", { style: styles.tdDate, children: formatRelative(record.updatedAt) })] }));
}
function ScoreBadge({ score }) {
    const color = score >= 70 ? "#16a34a" : score >= 40 ? "#f59e0b" : "#6b7280";
    return (_jsx("span", { style: { ...styles.scoreBadge, color, borderColor: color }, children: score }));
}
function VerificationBadge({ humanVerified, verificationLevel, paymentCount, }) {
    if (paymentCount > 0 && humanVerified && verificationLevel === "orb") {
        return _jsx("span", { style: styles.badge("orb+paid"), children: "\uD83D\uDC8E Orb+Paid" });
    }
    if (paymentCount > 0 && humanVerified) {
        return _jsx("span", { style: styles.badge("paid+verified"), children: "\u2713 Verified+Paid" });
    }
    if (paymentCount > 0) {
        return _jsx("span", { style: styles.badge("paid"), children: "\uD83D\uDCB3 Paid" });
    }
    if (humanVerified && verificationLevel === "orb") {
        return _jsx("span", { style: styles.badge("orb"), children: "\uD83D\uDD2E Orb" });
    }
    if (humanVerified) {
        return _jsx("span", { style: styles.badge("device"), children: "\u2713 Device" });
    }
    return _jsx("span", { style: styles.badge("none"), children: "Unverified" });
}
// ---- Helpers ----
function formatRelative(iso) {
    try {
        const diff = Date.now() - new Date(iso).getTime();
        const mins = Math.floor(diff / 60000);
        if (mins < 1)
            return "just now";
        if (mins < 60)
            return `${mins}m ago`;
        const hrs = Math.floor(mins / 60);
        if (hrs < 24)
            return `${hrs}h ago`;
        const days = Math.floor(hrs / 24);
        return `${days}d ago`;
    }
    catch {
        return iso;
    }
}
const BADGE_COLORS = {
    "orb+paid": { bg: "#faf5ff", color: "#7c3aed" },
    "paid+verified": { bg: "#f0fdf4", color: "#16a34a" },
    paid: { bg: "#fff7ed", color: "#c2410c" },
    orb: { bg: "#faf5ff", color: "#7c3aed" },
    device: { bg: "#eff6ff", color: "#1d4ed8" },
    none: { bg: "#f9fafb", color: "#6b7280" },
};
const styles = {
    loading: { color: "#6b7280", padding: 16, fontSize: 13 },
    errorBox: {
        background: "#fef2f2",
        border: "1px solid #fca5a5",
        borderRadius: 6,
        padding: "10px 14px",
        fontSize: 13,
        color: "#991b1b",
    },
    emptyState: {
        textAlign: "center",
        padding: "20px 16px",
        color: "#6b7280",
    },
    emptyIcon: { fontSize: 28, marginBottom: 8 },
    emptyText: { fontSize: 14, fontWeight: 600, margin: "0 0 4px" },
    emptyHint: { fontSize: 12, margin: 0, lineHeight: 1.5 },
    widget: { padding: "0 0 4px" },
    table: {
        width: "100%",
        borderCollapse: "collapse",
        fontSize: 12,
    },
    th: {
        padding: "6px 8px",
        textAlign: "left",
        color: "#6b7280",
        fontWeight: 600,
        fontSize: 11,
        textTransform: "uppercase",
        letterSpacing: "0.04em",
        borderBottom: "1px solid #e5e7eb",
        background: "#f9fafb",
    },
    row: {
        borderBottom: "1px solid #f3f4f6",
    },
    tdSession: { padding: "7px 8px", verticalAlign: "middle" },
    tdScore: {
        padding: "7px 8px",
        textAlign: "center",
        verticalAlign: "middle",
    },
    tdVerified: { padding: "7px 8px", verticalAlign: "middle" },
    tdDate: { padding: "7px 8px", color: "#9ca3af", verticalAlign: "middle" },
    sessionId: {
        fontSize: 11,
        fontFamily: "monospace",
        color: "#374151",
    },
    nullifierBadge: {
        marginLeft: 4,
        fontSize: 10,
        title: "World ID nullifier",
    },
    scoreBadge: {
        display: "inline-block",
        padding: "2px 6px",
        borderRadius: 10,
        border: "1px solid",
        fontSize: 11,
        fontWeight: 700,
        fontFamily: "monospace",
    },
    badge: (variant) => ({
        display: "inline-block",
        padding: "2px 6px",
        borderRadius: 10,
        fontSize: 10,
        fontWeight: 600,
        background: BADGE_COLORS[variant].bg,
        color: BADGE_COLORS[variant].color,
        whiteSpace: "nowrap",
    }),
    footer: {
        textAlign: "right",
        paddingTop: 8,
        borderTop: "1px solid #f3f4f6",
    },
    link: { fontSize: 12, color: "#0ea5e9", textDecoration: "none" },
};
//# sourceMappingURL=RecentSignals.js.map
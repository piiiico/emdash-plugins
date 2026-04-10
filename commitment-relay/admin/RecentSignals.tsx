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
import type { CommitmentAggregate } from "../src/types.js";

/** Top-N recent records to show in the widget */
const WIDGET_LIMIT = 8;

export function RecentSignalsWidget() {
  const [records, setRecords] = React.useState<CommitmentAggregate[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        // Admin storage proxy — EmDash exposes plugin storage via admin API
        const res = await fetch(
          `/_emdash/admin/storage/@commit-eco/commitment-relay/commitments?limit=${WIDGET_LIMIT}&orderBy=updatedAt:desc`
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: CommitmentAggregate[] = await res.json();
        setRecords(Array.isArray(data) ? data : []);
      } catch {
        // If admin storage API isn't available, show empty state without error
        setRecords([]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return <div style={styles.loading}>Loading recent signals...</div>;
  }

  if (error) {
    return (
      <div style={styles.errorBox}>⚠ {error}</div>
    );
  }

  if (records.length === 0) {
    return (
      <div style={styles.emptyState}>
        <div style={styles.emptyIcon}>📡</div>
        <p style={styles.emptyText}>No engagement signals yet</p>
        <p style={styles.emptyHint}>
          Signals appear after visitors interact with pages that include the
          commitment-relay tracking script.
        </p>
      </div>
    );
  }

  return (
    <div style={styles.widget}>
      <table style={styles.table}>
        <thead>
          <tr>
            <th style={styles.th}>Session</th>
            <th style={styles.th}>Score</th>
            <th style={styles.th}>Status</th>
            <th style={styles.th}>Updated</th>
          </tr>
        </thead>
        <tbody>
          {records.map((record, i) => (
            <SignalRow key={record.id ?? i} record={record} />
          ))}
        </tbody>
      </table>
      <div style={styles.footer}>
        <a
          href="/_emdash/admin/plugins/@commit-eco/commitment-relay/relay-dashboard"
          style={styles.link}
        >
          View all signals →
        </a>
      </div>
    </div>
  );
}

// ---- Sub-components ----

function SignalRow({ record }: { record: CommitmentAggregate }) {
  const sessionDisplay = record.sessionId.length > 12
    ? `${record.sessionId.slice(0, 8)}…${record.sessionId.slice(-4)}`
    : record.sessionId;

  return (
    <tr style={styles.row}>
      <td style={styles.tdSession}>
        <code style={styles.sessionId}>{sessionDisplay}</code>
        {record.nullifierHash && (
          <span style={styles.nullifierBadge} title="World ID nullifier">🌍</span>
        )}
      </td>
      <td style={styles.tdScore}>
        <ScoreBadge score={record.score} />
      </td>
      <td style={styles.tdVerified}>
        <VerificationBadge
          humanVerified={record.humanVerified}
          verificationLevel={record.verificationLevel}
          paymentCount={record.paymentCount}
        />
      </td>
      <td style={styles.tdDate}>
        {formatRelative(record.updatedAt)}
      </td>
    </tr>
  );
}

function ScoreBadge({ score }: { score: number }) {
  const color = score >= 70 ? "#16a34a" : score >= 40 ? "#f59e0b" : "#6b7280";
  return (
    <span style={{ ...styles.scoreBadge, color, borderColor: color }}>
      {score}
    </span>
  );
}

function VerificationBadge({
  humanVerified,
  verificationLevel,
  paymentCount,
}: {
  humanVerified: boolean;
  verificationLevel?: "orb" | "device";
  paymentCount: number;
}) {
  if (paymentCount > 0 && humanVerified && verificationLevel === "orb") {
    return <span style={styles.badge("orb+paid")}>💎 Orb+Paid</span>;
  }
  if (paymentCount > 0 && humanVerified) {
    return <span style={styles.badge("paid+verified")}>✓ Verified+Paid</span>;
  }
  if (paymentCount > 0) {
    return <span style={styles.badge("paid")}>💳 Paid</span>;
  }
  if (humanVerified && verificationLevel === "orb") {
    return <span style={styles.badge("orb")}>🔮 Orb</span>;
  }
  if (humanVerified) {
    return <span style={styles.badge("device")}>✓ Device</span>;
  }
  return <span style={styles.badge("none")}>Unverified</span>;
}

// ---- Helpers ----

function formatRelative(iso: string): string {
  try {
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return `${days}d ago`;
  } catch {
    return iso;
  }
}

// ---- Styles ----

type BadgeVariant = "orb+paid" | "paid+verified" | "paid" | "orb" | "device" | "none";

const BADGE_COLORS: Record<BadgeVariant, { bg: string; color: string }> = {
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
    textAlign: "center" as const,
    padding: "20px 16px",
    color: "#6b7280",
  },
  emptyIcon: { fontSize: 28, marginBottom: 8 },
  emptyText: { fontSize: 14, fontWeight: 600, margin: "0 0 4px" },
  emptyHint: { fontSize: 12, margin: 0, lineHeight: 1.5 },
  widget: { padding: "0 0 4px" },
  table: {
    width: "100%",
    borderCollapse: "collapse" as const,
    fontSize: 12,
  },
  th: {
    padding: "6px 8px",
    textAlign: "left" as const,
    color: "#6b7280",
    fontWeight: 600,
    fontSize: 11,
    textTransform: "uppercase" as const,
    letterSpacing: "0.04em",
    borderBottom: "1px solid #e5e7eb",
    background: "#f9fafb",
  },
  row: {
    borderBottom: "1px solid #f3f4f6",
  },
  tdSession: { padding: "7px 8px", verticalAlign: "middle" as const },
  tdScore: {
    padding: "7px 8px",
    textAlign: "center" as const,
    verticalAlign: "middle" as const,
  },
  tdVerified: { padding: "7px 8px", verticalAlign: "middle" as const },
  tdDate: { padding: "7px 8px", color: "#9ca3af", verticalAlign: "middle" as const },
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
  badge: (variant: BadgeVariant) => ({
    display: "inline-block",
    padding: "2px 6px",
    borderRadius: 10,
    fontSize: 10,
    fontWeight: 600,
    background: BADGE_COLORS[variant].bg,
    color: BADGE_COLORS[variant].color,
    whiteSpace: "nowrap" as const,
  }),
  footer: {
    textAlign: "right" as const,
    paddingTop: 8,
    borderTop: "1px solid #f3f4f6",
  },
  link: { fontSize: 12, color: "#0ea5e9", textDecoration: "none" },
};

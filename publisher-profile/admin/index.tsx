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
import type {
  PublisherTrustProfile,
  CommitmentSignal,
  CommitmentSignals,
  PublishingMetrics,
  ProfileSnapshot,
} from "../src/types.js";

// ---- Publisher Trust Overview Widget ----

export function PublisherTrustOverviewWidget() {
  const [profile, setProfile] = React.useState<PublisherTrustProfile | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [recomputing, setRecomputing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const fetchProfile = React.useCallback(async (refresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const url = refresh ? "/trust-profile?refresh=1" : "/trust-profile";
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: PublisherTrustProfile = await res.json();
      setProfile(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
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
    return <div style={styles.loading}>Loading publisher profile...</div>;
  }

  if (error) {
    return (
      <div style={styles.errorBox}>
        <span>⚠ {error}</span>
        <button style={styles.retryBtn} onClick={() => fetchProfile(false)}>
          Retry
        </button>
      </div>
    );
  }

  const score = profile?.overallScore ?? 0;
  const signals = profile?.signals;

  return (
    <div style={styles.widget}>
      {/* Overall score */}
      <div style={styles.scoreRow}>
        <span style={{ ...styles.bigScore, color: scoreColor(score) }}>{score}</span>
        <span style={styles.scoreDenom}>/100</span>
        <span style={styles.scoreLabel}>Publisher Trust Score</span>
      </div>

      {/* 4 signal bars */}
      {signals && (
        <div style={styles.signalList}>
          {SIGNAL_ORDER.map((key) => {
            const sig: CommitmentSignal = signals[key as keyof CommitmentSignals];
            return (
              <SignalBar key={key} signal={sig} />
            );
          })}
        </div>
      )}

      {/* Summary */}
      {profile?.summary && (
        <p style={styles.summary}>{profile.summary}</p>
      )}

      {/* Footer */}
      <div style={styles.widgetFooter}>
        {profile?.computedAt && (
          <span style={styles.hint}>
            Last computed: {formatDate(profile.computedAt)}
          </span>
        )}
        <button
          style={{ ...styles.recomputeBtn, opacity: recomputing ? 0.6 : 1 }}
          onClick={handleRecompute}
          disabled={recomputing}
        >
          {recomputing ? "Recomputing..." : "Recompute now"}
        </button>
      </div>
    </div>
  );
}

// ---- Publisher Profile Page ----

export function PublisherProfilePage() {
  const [profile, setProfile] = React.useState<PublisherTrustProfile | null>(null);
  const [snapshots, setSnapshots] = React.useState<ProfileSnapshot[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch("/trust-profile");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: PublisherTrustProfile = await res.json();
        setProfile(data);
        // Snapshot history would come from storage — stub for now
        setSnapshots([]);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  return (
    <div style={styles.page}>
      <h1 style={styles.pageTitle}>Publisher Trust Profile</h1>
      <p style={styles.pageSubtitle}>
        Your site's behavioral commitment track record ·{" "}
        <a href="https://commit.eco" target="_blank" rel="noopener noreferrer">
          commit.eco
        </a>
      </p>

      <div style={styles.infoBox}>
        <h3 style={{ margin: "0 0 8px", fontSize: 14, fontWeight: 600 }}>
          What is a Publisher Trust Profile?
        </h3>
        <p style={{ margin: 0, fontSize: 13, lineHeight: 1.6 }}>
          Your publishing history IS a commitment signal. Consistent output over time,
          maintained content, and long-term presence are skin-in-the-game metrics that
          AI agents can use to assess source reliability. This profile is machine-readable
          and available at{" "}
          <code style={styles.inlineCode}>/trust-profile</code>.
        </p>
      </div>

      {loading && (
        <div style={styles.loading}>Loading profile data...</div>
      )}

      {error && (
        <div style={styles.errorBox}>⚠ {error} — make sure the plugin is active and has indexed content.</div>
      )}

      {profile && (
        <>
          {/* Score summary */}
          <div style={styles.section}>
            <div style={styles.scoreHero}>
              <span style={{ ...styles.heroScore, color: scoreColor(profile.overallScore) }}>
                {profile.overallScore}
              </span>
              <div style={styles.heroMeta}>
                <div style={styles.heroLabel}>Overall Trust Score</div>
                <div style={styles.heroSummary}>{profile.summary}</div>
              </div>
            </div>
          </div>

          {/* Metrics table */}
          <div style={styles.section}>
            <h2 style={styles.sectionTitle}>Publishing Metrics</h2>
            <MetricsTable metrics={profile.metrics} />
          </div>

          {/* Commitment signals */}
          <div style={styles.section}>
            <h2 style={styles.sectionTitle}>Commitment Signals</h2>
            <div style={styles.signalCards}>
              {SIGNAL_ORDER.map((key) => {
                const sig: CommitmentSignal = profile.signals[key as keyof CommitmentSignals];
                return <SignalCard key={key} signal={sig} />;
              })}
            </div>
          </div>

          {/* Score trend / snapshot history */}
          <div style={styles.section}>
            <h2 style={styles.sectionTitle}>Score History</h2>
            {snapshots.length > 1 ? (
              <SnapshotHistory snapshots={snapshots} />
            ) : (
              <p style={styles.hint}>
                Only one snapshot exists. History appears after the profile is recomputed
                multiple times (triggered automatically on content saves).
              </p>
            )}
          </div>

          {/* Settings reminder */}
          <div style={styles.section}>
            <h2 style={styles.sectionTitle}>Configuration</h2>
            <div style={styles.configBox}>
              <div style={styles.configRow}>
                <span style={styles.configKey}>Profile endpoint</span>
                <code style={styles.configValue}>/trust-profile</code>
              </div>
              <div style={styles.configRow}>
                <span style={styles.configKey}>Summary endpoint</span>
                <code style={styles.configValue}>/trust-profile/summary</code>
              </div>
              <div style={styles.configRow}>
                <span style={styles.configKey}>Publisher ID</span>
                <code style={styles.configValue}>{profile.publisherId || "(not set)"}</code>
              </div>
              <div style={styles.configRow}>
                <span style={styles.configKey}>Computed at</span>
                <span style={styles.configValue}>{formatDate(profile.computedAt)}</span>
              </div>
            </div>
            <p style={styles.hint}>
              Agents query{" "}
              <a href="/trust-profile" target="_blank" rel="noopener noreferrer">
                /trust-profile
              </a>{" "}
              for the machine-readable JSON. Change the endpoint path in plugin settings.
            </p>
          </div>
        </>
      )}
    </div>
  );
}

// ---- Sub-components ----

const SIGNAL_ORDER = ["temporal", "consistency", "longevity", "scale"] as const;

function SignalBar({ signal }: { signal: CommitmentSignal }) {
  return (
    <div style={styles.signalBarRow}>
      <div style={styles.signalBarLabel}>{signal.label}</div>
      <div style={styles.signalBarTrack}>
        <div style={styles.signalBarFill(signal.score)} />
      </div>
      <div style={{ ...styles.signalBarScore, color: scoreColor(signal.score) }}>
        {signal.score}
      </div>
    </div>
  );
}

function SignalCard({ signal }: { signal: CommitmentSignal }) {
  return (
    <div style={styles.signalCard}>
      <div style={styles.signalCardHeader}>
        <span style={{ ...styles.signalCardScore, color: scoreColor(signal.score) }}>
          {signal.score}
        </span>
        <span style={styles.signalCardLabel}>{signal.label}</span>
        <span style={styles.signalCardWeight}>weight {signal.weight}×</span>
      </div>
      <div style={styles.signalBarTrack}>
        <div style={styles.signalBarFill(signal.score)} />
      </div>
      <p style={styles.signalCardExplanation}>{signal.explanation}</p>
    </div>
  );
}

function MetricsTable({ metrics }: { metrics: PublishingMetrics }) {
  const rows: [string, string][] = [
    ["Total articles", String(metrics.totalArticles)],
    ["Years publishing", metrics.yearsPublishing.toFixed(1)],
    ["Consistency score", `${metrics.consistencyScore}/100`],
    ["Average content age", `${Math.round(metrics.avgContentAgeDays)} days`],
    ["Update ratio", `${Math.round(metrics.updateRatio * 100)}%`],
    ["First published", metrics.firstPublishedAt ? formatDate(metrics.firstPublishedAt) : "—"],
    ["Most recent", metrics.lastPublishedAt ? formatDate(metrics.lastPublishedAt) : "—"],
  ];

  return (
    <table style={styles.table}>
      <tbody>
        {rows.map(([label, value]) => (
          <tr key={label}>
            <td style={styles.tableLabel}>{label}</td>
            <td style={styles.tableValue}>{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SnapshotHistory({ snapshots }: { snapshots: ProfileSnapshot[] }) {
  return (
    <table style={styles.table}>
      <thead>
        <tr>
          <th style={styles.tableLabel}>Computed at</th>
          <th style={styles.tableLabel}>Score</th>
          <th style={styles.tableLabel}>Articles</th>
        </tr>
      </thead>
      <tbody>
        {snapshots.map((snap) => (
          <tr key={snap.id}>
            <td style={styles.tableValue}>{formatDate(snap.computedAt)}</td>
            <td style={{ ...styles.tableValue, color: scoreColor(snap.profile.overallScore), fontWeight: 600 }}>
              {snap.profile.overallScore}
            </td>
            <td style={styles.tableValue}>{snap.profile.metrics.totalArticles}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ---- Helpers ----

function scoreColor(score: number): string {
  if (score >= 80) return "#16a34a";
  if (score >= 50) return "#f59e0b";
  return "#dc2626";
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString();
  } catch {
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
  scoreLabel: { fontSize: 12, color: "#6b7280", textTransform: "uppercase" as const, letterSpacing: "0.05em" },
  signalList: { display: "flex", flexDirection: "column" as const, gap: 6, marginBottom: 10 },
  signalBarRow: { display: "flex", alignItems: "center", gap: 8 },
  signalBarLabel: { width: 90, fontSize: 11, color: "#374151", flexShrink: 0 },
  signalBarTrack: { flex: 1, height: 6, background: "#e5e7eb", borderRadius: 3, overflow: "hidden" },
  signalBarFill: (score: number) => ({
    height: "100%",
    width: `${score}%`,
    background: score >= 80 ? "#16a34a" : score >= 50 ? "#f59e0b" : "#dc2626",
    borderRadius: 3,
    transition: "width 0.3s ease",
  }),
  signalBarScore: { width: 28, textAlign: "right" as const, fontSize: 12, fontWeight: 600, flexShrink: 0 },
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
  heroLabel: { fontSize: 13, color: "#6b7280", textTransform: "uppercase" as const, letterSpacing: "0.05em", marginBottom: 4 },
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
  table: { width: "100%", borderCollapse: "collapse" as const, fontSize: 13 },
  tableLabel: { padding: "8px 12px", color: "#6b7280", fontWeight: 500, borderBottom: "1px solid #f3f4f6", textAlign: "left" as const, width: "40%" },
  tableValue: { padding: "8px 12px", color: "#111827", borderBottom: "1px solid #f3f4f6", fontFamily: "monospace", textAlign: "left" as const },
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

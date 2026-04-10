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
import type { RelayStats, CommitmentAggregate } from "../src/types.js";

export function RelayDashboardPage() {
  const [stats, setStats] = React.useState<RelayStats | null>(null);
  const [distribution, setDistribution] = React.useState<ScoreDistribution | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);

      // Load stats (public endpoint)
      try {
        const res = await fetch("/_emdash/plugins/@commit-eco/commitment-relay/stats");
        if (!res.ok) throw new Error(`Stats HTTP ${res.status}`);
        const data: RelayStats = await res.json();
        setStats(data);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load stats");
        setLoading(false);
        return;
      }

      // Load score distribution from storage (best-effort)
      try {
        const res = await fetch(
          "/_emdash/admin/storage/@commit-eco/commitment-relay/commitments?limit=1000&orderBy=updatedAt:desc"
        );
        if (res.ok) {
          const records: CommitmentAggregate[] = await res.json();
          if (Array.isArray(records)) {
            setDistribution(computeDistribution(records));
          }
        }
      } catch {
        // Non-fatal — distribution is optional
      }

      setLoading(false);
    };
    load();
  }, []);

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.pageTitle}>Commitment Relay Dashboard</h1>
          <p style={styles.pageSubtitle}>
            Human engagement signals for the Commit trust network ·{" "}
            <a href="https://commit.eco" target="_blank" rel="noopener noreferrer" style={styles.externalLink}>
              commit.eco
            </a>
          </p>
        </div>
        <a
          href="/_emdash/admin/settings/plugins/@commit-eco/commitment-relay"
          style={styles.settingsBtn}
        >
          ⚙ Settings
        </a>
      </div>

      {/* L4 context box */}
      <div style={styles.infoBox}>
        <h3 style={styles.infoTitle}>What is the Commitment Relay?</h3>
        <p style={styles.infoText}>
          Real humans returning to your site, spending time, and paying with x402 are
          the strongest trust signals in the Commit L4 network.{" "}
          <strong>L3</strong> (TAP, x402) tells agents <em>who</em> you are.{" "}
          <strong>L4 (Commit)</strong> tells them whether to <em>trust</em> you — based
          on behavioral history that cannot be faked. This relay collects, aggregates,
          and forwards those signals to the Commit network with privacy preserved.
        </p>
      </div>

      {loading && (
        <div style={styles.loading}>Loading relay data...</div>
      )}

      {error && (
        <div style={styles.errorBox}>⚠ {error}</div>
      )}

      {stats && (
        <>
          {/* Stats cards */}
          <div style={styles.section}>
            <h2 style={styles.sectionTitle}>Engagement Overview</h2>
            <div style={styles.statsRow}>
              <BigStat
                icon="👤"
                label="Verified Humans"
                value={stats.verifiedHumans}
                color="#0ea5e9"
                help="World ID verified unique humans (device or orb level)"
              />
              <BigStat
                icon="🔮"
                label="Orb Verified"
                value={stats.orbVerifiedHumans}
                color="#8b5cf6"
                help="Biometric (orb) verified humans — highest confidence"
              />
              <BigStat
                icon="🔄"
                label="Total Sessions"
                value={stats.totalSessions}
                color="#16a34a"
                help="Sum of all distinct sessions across all visitors"
              />
              <BigStat
                icon="💎"
                label="Deep Engagements"
                value={stats.deepEngagements}
                color="#f59e0b"
                help="Visitors above the deep-session threshold (configurable)"
              />
              <BigStat
                icon="💳"
                label="x402 Payments"
                value={stats.paymentCount}
                color="#dc2626"
                help="x402 micropayments — strongest commitment signal (real money)"
              />
            </div>
            {stats.summary && (
              <p style={styles.summaryCopy}>{stats.summary}</p>
            )}
            <p style={styles.updatedAt}>
              Last updated: {formatDate(stats.updatedAt)}
            </p>
          </div>

          {/* Score distribution chart */}
          <div style={styles.section}>
            <h2 style={styles.sectionTitle}>Score Distribution</h2>
            {distribution ? (
              <ScoreDistributionChart distribution={distribution} />
            ) : (
              <p style={styles.hint}>
                Score distribution loads from storage — no records yet, or storage API
                not available.
              </p>
            )}
          </div>
        </>
      )}

      {/* API endpoints reference */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>Integration Endpoints</h2>
        <div style={styles.endpointList}>
          <EndpointRow
            method="POST"
            path="/event"
            description="Receive engagement event from client-side tracking script"
            params='{ sessionId, visitCount, totalSeconds, sessions, firstSeen, lastSeen, worldIdProof? }'
          />
          <EndpointRow
            method="POST"
            path="/x402-signal"
            description="Log an x402 payment as a high-weight commitment signal"
            params='{ sessionId, amount, network?, contentId? }'
          />
          <EndpointRow
            method="GET"
            path="/stats"
            description="Public aggregate stats — use in social proof widgets or Commit API forwarding"
            params="(no params)"
          />
          <EndpointRow
            method="GET"
            path="/script.js"
            description="Lightweight client-side tracking script (include in Astro pages)"
            params="data-endpoint, data-world-id-app, data-world-id-action"
          />
          <EndpointRow
            method="GET"
            path="/widget.js"
            description="Social proof badge widget (shows verified human count)"
            params="data-target, data-label"
          />
        </div>
        <p style={styles.hint}>
          All paths are relative to{" "}
          <code style={styles.code}>/_emdash/plugins/@commit-eco/commitment-relay/</code>
        </p>
      </div>

      {/* Settings reminder */}
      <div style={styles.section}>
        <h2 style={styles.sectionTitle}>Configuration</h2>
        <div style={styles.configBox}>
          <ConfigRow label="Commit API" value="Configure in plugin settings to forward signals to the Commit trust network" />
          <ConfigRow label="Site ID" value="Your site's identifier in the Commit network (required for forwarding)" />
          <ConfigRow label="World ID App" value="From developer.worldcoin.org — scopes the ZK nullifier to your site" />
          <ConfigRow label="Deep Threshold" value="Session count required before a visitor counts as 'deep engagement'" />
          <ConfigRow label="Privacy" value="Only aggregates forwarded — no individual PII, sessionId or nullifier hash only" />
        </div>
        <a
          href="/_emdash/admin/settings/plugins/@commit-eco/commitment-relay"
          style={styles.configLink}
        >
          Open plugin settings →
        </a>
      </div>
    </div>
  );
}

// ---- Sub-components ----

function BigStat({
  icon,
  label,
  value,
  color,
  help,
}: {
  icon: string;
  label: string;
  value: number;
  color: string;
  help: string;
}) {
  return (
    <div style={styles.bigStat} title={help}>
      <div style={styles.bigStatIcon}>{icon}</div>
      <div style={{ ...styles.bigStatValue, color }}>{value.toLocaleString()}</div>
      <div style={styles.bigStatLabel}>{label}</div>
    </div>
  );
}

interface ScoreDistribution {
  buckets: Array<{ range: string; count: number; label: string }>;
  total: number;
}

function computeDistribution(records: CommitmentAggregate[]): ScoreDistribution {
  const buckets = [
    { range: "0–24", label: "Unengaged", count: 0 },
    { range: "25–49", label: "Light", count: 0 },
    { range: "50–74", label: "Engaged", count: 0 },
    { range: "75–100", label: "Deep", count: 0 },
  ];
  for (const r of records) {
    const score = r.score ?? 0;
    if (score < 25) buckets[0].count++;
    else if (score < 50) buckets[1].count++;
    else if (score < 75) buckets[2].count++;
    else buckets[3].count++;
  }
  return { buckets, total: records.length };
}

function ScoreDistributionChart({ distribution }: { distribution: ScoreDistribution }) {
  const max = Math.max(...distribution.buckets.map((b) => b.count), 1);
  const COLORS = ["#e5e7eb", "#f59e0b", "#16a34a", "#0ea5e9"];

  return (
    <div style={styles.chartWrapper}>
      <div style={styles.bars}>
        {distribution.buckets.map((bucket, i) => {
          const heightPct = (bucket.count / max) * 100;
          return (
            <div key={bucket.range} style={styles.barCol}>
              <div style={styles.barTrack}>
                <div
                  style={{
                    ...styles.barFill,
                    height: `${Math.max(heightPct, 2)}%`,
                    background: COLORS[i],
                  }}
                />
              </div>
              <div style={styles.barCount}>{bucket.count}</div>
              <div style={styles.barRange}>{bucket.range}</div>
              <div style={styles.barBucketLabel}>{bucket.label}</div>
            </div>
          );
        })}
      </div>
      <p style={styles.chartCaption}>
        {distribution.total} total records · higher scores = stronger commitment signals
      </p>
    </div>
  );
}

function EndpointRow({
  method,
  path,
  description,
  params,
}: {
  method: string;
  path: string;
  description: string;
  params: string;
}) {
  return (
    <div style={styles.endpoint}>
      <div style={styles.endpointHeader}>
        <span style={styles.method(method)}>{method}</span>
        <code style={styles.endpointPath}>{path}</code>
      </div>
      <p style={styles.endpointDesc}>{description}</p>
      <code style={styles.endpointParams}>{params}</code>
    </div>
  );
}

function ConfigRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={styles.configRow}>
      <span style={styles.configKey}>{label}</span>
      <span style={styles.configValue}>{value}</span>
    </div>
  );
}

// ---- Helpers ----

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString();
  } catch {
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
    textAlign: "center" as const,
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
    textTransform: "uppercase" as const,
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
  chartWrapper: { },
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
    flexDirection: "column" as const,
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
  barBucketLabel: { fontSize: 10, color: "#9ca3af", textTransform: "uppercase" as const, letterSpacing: "0.03em" },
  chartCaption: { fontSize: 12, color: "#9ca3af", textAlign: "center" as const, margin: "4px 0 0" },
  // Endpoints
  endpointList: { display: "flex", flexDirection: "column" as const, gap: 10 },
  endpoint: { border: "1px solid #e5e7eb", borderRadius: 8, padding: 14 },
  endpointHeader: { display: "flex", alignItems: "center", gap: 8, marginBottom: 6 },
  method: (m: string) => ({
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
    wordBreak: "break-all" as const,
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

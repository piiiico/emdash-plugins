/**
 * Admin UI — Commit Trust Gate
 *
 * Two widgets:
 * - trust-overview: score distribution, saves allowed vs blocked
 * - recent-blocks: last 10 blocked operations
 *
 * One page:
 * - /trust-dashboard: full agent leaderboard + settings
 *
 * Note: This is a minimal React UI for EmDash admin. EmDash admin
 * components are injected via the adminEntry path in the plugin manifest.
 */

import React from "react";

// ---- Types ----

interface TrustAuditRecord {
  id: string;
  agentId: string;
  collection: string;
  action: string;
  pass: boolean;
  score: number;
  threshold: number;
  reason?: string;
  logOnly: boolean;
  checkedAt: string;
}

// ---- Trust Overview Widget ----

export function TrustOverviewWidget() {
  const [stats, setStats] = React.useState<{
    totalChecks: number;
    allowed: number;
    blocked: number;
    uniqueAgents: number;
    avgScore: number;
  } | null>(null);

  React.useEffect(() => {
    // In production: call EmDash admin API to get storage stats
    // ctx.storage.trustChecks.list() from the admin context
    // For now, show placeholder UI structure
    setStats({
      totalChecks: 0,
      allowed: 0,
      blocked: 0,
      uniqueAgents: 0,
      avgScore: 0,
    });
  }, []);

  if (!stats) return <div style={styles.loading}>Loading trust data...</div>;

  const blockRate = stats.totalChecks > 0
    ? Math.round((stats.blocked / stats.totalChecks) * 100)
    : 0;

  return (
    <div style={styles.widget}>
      <div style={styles.statGrid}>
        <Stat label="Unique Agents" value={stats.uniqueAgents} />
        <Stat label="Saves Allowed" value={stats.allowed} color="#16a34a" />
        <Stat label="Saves Blocked" value={stats.blocked} color="#dc2626" />
        <Stat label="Block Rate" value={`${blockRate}%`} />
      </div>
      <div style={styles.scoreBar}>
        <div style={styles.scoreBarFill(stats.avgScore)} />
      </div>
      <p style={styles.hint}>
        Avg trust score: {stats.avgScore}/100
        &nbsp;·&nbsp;
        <a href="/_emdash/admin/plugins/@commit-eco/emdash-trust/trust-dashboard">
          View dashboard →
        </a>
      </p>
    </div>
  );
}

// ---- Recent Blocks Widget ----

export function RecentBlocksWidget() {
  const [blocks, setBlocks] = React.useState<TrustAuditRecord[]>([]);

  React.useEffect(() => {
    // In production: ctx.storage.trustChecks.list({ where: { pass: false }, limit: 10, orderBy: { checkedAt: "desc" } })
    setBlocks([]);
  }, []);

  if (blocks.length === 0) {
    return (
      <div style={styles.emptyState}>
        <span style={{ fontSize: 24 }}>✓</span>
        <p>No blocked operations</p>
      </div>
    );
  }

  return (
    <div style={styles.widget}>
      {blocks.map((block) => (
        <div key={block.id} style={styles.blockRow}>
          <div style={styles.blockAgent}>{block.agentId}</div>
          <div style={styles.blockMeta}>
            {block.action} in {block.collection}
            &nbsp;·&nbsp;
            score {block.score}/{block.threshold}
            &nbsp;·&nbsp;
            {new Date(block.checkedAt).toLocaleTimeString()}
          </div>
          {block.reason && (
            <div style={styles.blockReason}>{block.reason}</div>
          )}
        </div>
      ))}
    </div>
  );
}

// ---- Trust Dashboard Page ----

export function TrustDashboardPage() {
  return (
    <div style={styles.page}>
      <h1 style={styles.pageTitle}>Agent Trust Dashboard</h1>
      <p style={styles.pageSubtitle}>
        Commit L4 governance layer · Powered by{" "}
        <a href="https://commit.eco" target="_blank" rel="noopener noreferrer">
          commit.eco
        </a>
      </p>

      <div style={styles.l4Box}>
        <h3>What is L4 Trust?</h3>
        <p>
          <strong>L3</strong> (TAP, x402, MCP) tells you <em>who</em> the agent is and
          whether it paid. <strong>L4 (Commit)</strong> tells you whether to{" "}
          <em>trust</em> it based on behavioral history.
        </p>
        <p>
          This plugin gates content mutations on trust scores from the Commit API.
          Every allowed mutation builds the agent's behavioral profile; every payment
          via x402 is logged as a high-weight commitment signal.
        </p>
      </div>

      <div style={styles.section}>
        <h2>Agent Leaderboard</h2>
        <p style={styles.hint}>
          No agents have interacted yet. Trust scores appear after the first content mutation.
        </p>
      </div>

      <div style={styles.section}>
        <h2>API Endpoints</h2>
        <div style={styles.endpoints}>
          <Endpoint
            method="GET"
            path="/_emdash/plugins/@commit-eco/emdash-trust/trust-status"
            description="Check agent trust score. Use in Astro pages before x402.enforce()."
            params="?agent=<agent_id>"
          />
          <Endpoint
            method="POST"
            path="/_emdash/plugins/@commit-eco/emdash-trust/commitment-relay"
            description="Submit a human behavioral signal (World ID verified or anonymous)."
            params='{ agentId, worldIdProof?, event: "visit"|"return"|"convert" }'
          />
          <Endpoint
            method="POST"
            path="/_emdash/plugins/@commit-eco/emdash-trust/x402-signal"
            description="Log a completed x402 payment as a commitment event."
            params="{ agentId, amount, network?, contentId? }"
          />
        </div>
      </div>
    </div>
  );
}

// ---- Helpers ----

function Stat({ label, value, color }: { label: string; value: string | number; color?: string }) {
  return (
    <div style={styles.stat}>
      <div style={{ ...styles.statValue, color: color ?? "#111827" }}>{value}</div>
      <div style={styles.statLabel}>{label}</div>
    </div>
  );
}

function Endpoint({ method, path, description, params }: {
  method: string;
  path: string;
  description: string;
  params: string;
}) {
  return (
    <div style={styles.endpoint}>
      <div style={styles.endpointHeader}>
        <span style={styles.method(method)}>{method}</span>
        <code style={styles.path}>{path}</code>
      </div>
      <p style={styles.endpointDesc}>{description}</p>
      <code style={styles.params}>{params}</code>
    </div>
  );
}

// ---- Styles ----

const styles = {
  loading: { color: "#6b7280", padding: 16 },
  widget: { padding: "0 4px" },
  statGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 },
  stat: { textAlign: "center" as const },
  statValue: { fontSize: 24, fontWeight: 700 },
  statLabel: { fontSize: 11, color: "#6b7280", textTransform: "uppercase" as const },
  scoreBar: { height: 6, background: "#e5e7eb", borderRadius: 3, overflow: "hidden", marginBottom: 8 },
  scoreBarFill: (score: number) => ({
    height: "100%",
    width: `${score}%`,
    background: score >= 70 ? "#16a34a" : score >= 40 ? "#f59e0b" : "#dc2626",
    borderRadius: 3,
    transition: "width 0.3s ease",
  }),
  hint: { fontSize: 12, color: "#6b7280", margin: "4px 0 0" },
  emptyState: { textAlign: "center" as const, color: "#6b7280", padding: 24 },
  blockRow: { padding: "8px 0", borderBottom: "1px solid #f3f4f6" },
  blockAgent: { fontWeight: 600, fontSize: 13, fontFamily: "monospace" },
  blockMeta: { fontSize: 12, color: "#6b7280", marginTop: 2 },
  blockReason: { fontSize: 11, color: "#dc2626", marginTop: 2 },
  page: { padding: "24px 32px", maxWidth: 800 },
  pageTitle: { fontSize: 24, fontWeight: 700, margin: "0 0 4px" },
  pageSubtitle: { color: "#6b7280", margin: "0 0 24px" },
  l4Box: {
    background: "#f0fdf4",
    border: "1px solid #86efac",
    borderRadius: 8,
    padding: 16,
    marginBottom: 24,
    fontSize: 14,
    lineHeight: 1.6,
  },
  section: { marginBottom: 24 },
  endpoints: { display: "flex", flexDirection: "column" as const, gap: 12 },
  endpoint: { border: "1px solid #e5e7eb", borderRadius: 8, padding: 16 },
  endpointHeader: { display: "flex", alignItems: "center", gap: 8, marginBottom: 8 },
  method: (m: string) => ({
    background: m === "GET" ? "#dbeafe" : "#fef3c7",
    color: m === "GET" ? "#1d4ed8" : "#92400e",
    padding: "2px 8px",
    borderRadius: 4,
    fontSize: 11,
    fontWeight: 700,
    fontFamily: "monospace",
  }),
  path: { fontSize: 13, color: "#111827" },
  endpointDesc: { margin: "0 0 8px", fontSize: 13, color: "#374151" },
  params: { display: "block", background: "#f9fafb", padding: 8, borderRadius: 4, fontSize: 12, color: "#6b7280" },
};

// ---- Default Export (admin entry) ----

export default {
  widgets: {
    "trust-overview": TrustOverviewWidget,
    "recent-blocks": RecentBlocksWidget,
  },
  pages: {
    "/trust-dashboard": TrustDashboardPage,
  },
};

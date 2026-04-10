// Types for the Commit Trust Gate plugin

export interface PluginSettings {
  /** Commit API base URL */
  commitApiUrl: string;
  /** Minimum trust score (0-100) to allow content mutations */
  trustThreshold: number;
  /** Block agents not found in Commit */
  blockUnknownAgents: boolean;
  /** Skip trust check for human editors (non-agent users) */
  humanBypass: boolean;
  /** Log-only mode: record results without blocking */
  logOnly: boolean;
  /** Comma-separated collection names to gate, or * for all */
  collections: string;
  /**
   * Demo mode: synthetic trust scores keyed by agent ID.
   *
   * When an agent ID matches a key here, its score is returned directly
   * without calling the Commit API. This lets you demonstrate the full
   * trust gradient (allowed / blocked / unknown) without live API data.
   *
   * Example: { "agent-alpha": 82, "agent-beta": 31, "agent-gamma": 0 }
   *
   * Leave empty (default) to use the live Commit API for all agents.
   */
  demoAgents?: Record<string, number>;
}

export const DEFAULT_SETTINGS: PluginSettings = {
  commitApiUrl: "https://poc-backend.amdal-dev.workers.dev",
  trustThreshold: 50,
  blockUnknownAgents: true,
  humanBypass: true,
  logOnly: false,
  collections: "*",
  // Demo agents: pre-seeded for live demonstrations.
  // Three tiers: trusted (82), borderline (31), blocked (0).
  demoAgents: {
    "agent-alpha": 82,  // trusted — above default threshold of 50
    "agent-beta": 31,   // blocked — below threshold
    "agent-gamma": 0,   // blocked — no signals at all
  },
};

export interface TrustCheckResult {
  entityId: string;
  pass: boolean;
  score: number;        // 0-100, from Commit
  threshold: number;    // 0-100, configured
  reason?: TrustBlockReason;
  checkedAt: string;
}

export type TrustBlockReason =
  | "BELOW_THRESHOLD"
  | "ENTITY_NOT_FOUND"
  | "API_ERROR"
  | "API_UNAVAILABLE";

export interface CommitSearchResult {
  query: string;
  count: number;
  results: Array<{
    orgNumber: string;
    name: string;
    isActive: boolean;
    signals: {
      temporal: number;
      financial: number;
      operational: number;
      overall: number;
    };
    summary: string;
  }>;
}

export interface TrustAuditRecord {
  id: string;
  agentId: string;
  collection: string;
  action: "create" | "update" | "delete";
  pass: boolean;
  score: number;
  threshold: number;
  reason?: string;
  logOnly: boolean;
  checkedAt: string;
}

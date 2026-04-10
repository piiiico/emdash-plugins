// Types for the Commitment Relay plugin

/**
 * Plugin settings, configurable via EmDash admin.
 */
export interface RelaySettings {
  /** Commit API base URL for forwarding aggregates */
  commitApiUrl: string;
  /** Site identifier for Commit API */
  siteId: string;
  /** World ID App ID (from developer.worldcoin.org) */
  worldIdAppId: string;
  /** World ID Action ID (ZK nullifier scope) */
  worldIdAction: string;
  /** Minimum sessions before a commitment is considered "deep" */
  deepSessionThreshold: number;
  /** Require World ID verification to submit engagement data */
  requireVerification: boolean;
  /** Forward aggregates to Commit API (disable for local-only mode) */
  forwardToCommit: boolean;
}

export const DEFAULT_SETTINGS: RelaySettings = {
  commitApiUrl: "https://poc-backend.amdal-dev.workers.dev",
  siteId: "",
  worldIdAppId: "app_a2868bad17534bb7e8bc82de8df73773",
  worldIdAction: "commitment-relay",
  deepSessionThreshold: 3,
  requireVerification: false, // opt-in by default so unverified still contributes
  forwardToCommit: true,
};

/**
 * A single engagement event from a browser session.
 * This is what the client-side script sends to POST /event.
 *
 * Privacy: sessionId is a random per-device token (no PII).
 * worldIdProof is optional — elevates weight if present.
 */
export interface EngagementEvent {
  /** Random per-device session token (set in localStorage) */
  sessionId: string;
  /** The site domain (informational; server authoritative) */
  domain?: string;
  /** Visit count this session (client tracked) */
  visitCount: number;
  /** Seconds spent on page this session */
  totalSeconds: number;
  /** Number of distinct sessions (client tracked) */
  sessions: number;
  /** ISO timestamp of first observed visit */
  firstSeen: string;
  /** ISO timestamp of most recent visit */
  lastSeen: string;
  /** Optional: World ID proof for sybil-resistant contribution */
  worldIdProof?: WorldIdProof;
}

/**
 * World ID OIDC-compatible proof structure.
 * Obtained via World ID widget → IDKit → nullifier_hash + proof.
 */
export interface WorldIdProof {
  /** The nullifier hash — ZK pseudonym, stable per (appId, action, user) */
  nullifier_hash: string;
  /** The Merkle proof */
  proof: string;
  /** The Merkle root used */
  merkle_root: string;
  /** Verification level: "orb" | "device" */
  verification_level: "orb" | "device";
}

/**
 * Aggregate commitment record stored per sessionId.
 * Server never stores individual identity — only behavioral aggregates.
 */
export interface CommitmentAggregate {
  /** EmDash storage ULID — assigned on create, used for updates */
  id?: string;
  /** Random session token (not linked to any identity) */
  sessionId: string;
  /** Commitment score 0-100 (computed from behavioral signals) */
  score: number;
  /** Number of page visits */
  visitCount: number;
  /** Total seconds on site */
  totalSeconds: number;
  /** Number of distinct sessions */
  sessions: number;
  /** Whether World ID verified (device or orb) */
  humanVerified: boolean;
  /** Verification level if verified */
  verificationLevel?: "orb" | "device";
  /** ZK nullifier hash (if verified — replaces sessionId as stable ID) */
  nullifierHash?: string;
  /** x402 payment count (strongest signal) */
  paymentCount: number;
  /** Total x402 amount paid */
  totalPaid: number;
  /** ISO timestamp first seen */
  firstSeen: string;
  /** ISO timestamp last seen */
  lastSeen: string;
  /** ISO timestamp created */
  createdAt: string;
  /** ISO timestamp updated */
  updatedAt: string;
}

/**
 * Stats endpoint response: what gets exposed publicly.
 * Aggregate only — no individual data.
 */
export interface RelayStats {
  /** Number of World ID verified humans who have returned */
  verifiedHumans: number;
  /** Number of orb-verified humans */
  orbVerifiedHumans: number;
  /** Total distinct sessions (verified + unverified) */
  totalSessions: number;
  /** Number of "deep" engagements (sessions > threshold) */
  deepEngagements: number;
  /** Total x402 payments (strongest signal) */
  paymentCount: number;
  /** Human-readable summary string */
  summary: string;
  /** ISO timestamp of last update */
  updatedAt: string;
}

/**
 * A logged x402 payment signal.
 */
export interface PaymentSignal {
  /** Session or agent identifier */
  sessionId: string;
  /** Payment amount string e.g. "0.01" */
  amount: string;
  /** Network identifier e.g. "eip155:8453" */
  network: string;
  /** Content item paid for */
  contentId?: string;
  /** ISO timestamp */
  timestamp: string;
  /** ISO created at */
  createdAt: string;
}

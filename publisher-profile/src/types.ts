/**
 * Types for the Publisher Trust Profile plugin.
 *
 * A commitment-based trust profile for the EmDash site itself.
 * The publisher's behavioral track record IS a commitment — consistent publishing
 * over time, content longevity, return readership — skin in the game made legible.
 */

export interface PublisherProfileSettings {
  /** Site name (used in the public trust profile) */
  siteName: string;
  /** Site URL (used in the public trust profile) */
  siteUrl: string;
  /** Optional: submit this profile to the Commit API for cross-site indexing */
  commitApiUrl: string | null;
  /** Public endpoint path for agent queries (relative, e.g. /trust-profile) */
  profileEndpointPath: string;
  /** Collections to include in article counting */
  includedCollections: string;
  /** Show the Publisher Trust widget in the admin dashboard */
  showAdminWidget: boolean;
}

export const DEFAULT_SETTINGS: PublisherProfileSettings = {
  siteName: "",
  siteUrl: "",
  commitApiUrl: null,
  profileEndpointPath: "/trust-profile",
  includedCollections: "*",
  showAdminWidget: true,
};

/** Computed metrics from the article corpus */
export interface PublishingMetrics {
  /** ISO date of the first published article */
  firstPublishedAt: string | null;
  /** ISO date of the most recent published article */
  lastPublishedAt: string | null;
  /** Total number of published articles */
  totalArticles: number;
  /** Years since first publication (fractional) */
  yearsPublishing: number;
  /**
   * Consistency score: 0-100.
   * Measures how evenly distributed publishing is over time.
   * 100 = perfectly uniform; 0 = all articles on a single day.
   */
  consistencyScore: number;
  /**
   * Content longevity: average age of articles in days.
   * Older, maintained content = deeper commitment.
   */
  avgContentAgeDays: number;
  /**
   * Update ratio: fraction of articles that have been updated after initial publish.
   * Active maintenance = commitment to accuracy.
   */
  updateRatio: number;
}

/** The full trust profile returned from the endpoint and shown in the widget */
export interface PublisherTrustProfile {
  /** Profile schema version (for forward compat) */
  schemaVersion: "1.0";
  /** Unique publisher identifier — site URL is the canonical ID */
  publisherId: string;
  /** Human-readable site name */
  siteName: string;
  /** ISO timestamp when this profile was computed */
  computedAt: string;
  /** Publishing metrics */
  metrics: PublishingMetrics;
  /**
   * Commitment signals — typed, machine-readable for agent consumption.
   * Each signal is a normalised 0-100 score with an explanation.
   */
  signals: CommitmentSignals;
  /**
   * Overall trust score: weighted average of signals.
   * 0-100. Agents can use this as a single threshold.
   */
  overallScore: number;
  /** Human-readable summary for display */
  summary: string;
}

export interface CommitmentSignal {
  score: number;       // 0-100
  weight: number;      // relative weight in overallScore
  label: string;       // short display label
  explanation: string; // one-sentence explanation of what this signal measures
}

export interface CommitmentSignals {
  /**
   * Temporal commitment: how long the publisher has been active.
   * Score = min(years * 10, 100). 10+ years = perfect score.
   */
  temporal: CommitmentSignal;
  /**
   * Publishing consistency: regularity of output over time.
   * Spiky publishing (burst and abandon) = lower score.
   */
  consistency: CommitmentSignal;
  /**
   * Content depth: average content age, scaled by update activity.
   * Old content that is maintained = deep commitment.
   */
  longevity: CommitmentSignal;
  /**
   * Scale: total article count as a proxy for resource investment.
   * 100+ articles = max score. Logarithmic scaling.
   */
  scale: CommitmentSignal;
}

/** Cached snapshot stored in plugin storage */
export interface ProfileSnapshot {
  id: string;
  computedAt: string;
  profile: PublisherTrustProfile;
  ttlSeconds: number;
}

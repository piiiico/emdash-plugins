/**
 * Publishing metrics computation.
 *
 * Takes raw content entries and derives commitment signals from behavioral data:
 * - How long the publisher has been active
 * - How consistently they publish over time
 * - Whether old content is maintained
 * - Scale of the corpus
 *
 * No external calls — pure computation from EmDash content data.
 */

import type { PublishingMetrics, CommitmentSignals, CommitmentSignal } from "./types.js";

interface ContentEntry {
  publishedAt: string;      // ISO date
  updatedAt?: string | null; // ISO date, if maintained
}

/**
 * Compute raw publishing metrics from an array of content entries.
 */
export function computeMetrics(entries: ContentEntry[]): PublishingMetrics {
  const published = entries.filter((e) => Boolean(e.publishedAt));
  if (published.length === 0) {
    return {
      firstPublishedAt: null,
      lastPublishedAt: null,
      totalArticles: 0,
      yearsPublishing: 0,
      consistencyScore: 0,
      avgContentAgeDays: 0,
      updateRatio: 0,
    };
  }

  const dates = published
    .map((e) => new Date(e.publishedAt).getTime())
    .filter((t) => !isNaN(t))
    .sort((a, b) => a - b);

  // Only count entries with parseable dates
  const validCount = dates.length;
  if (validCount === 0) {
    return {
      firstPublishedAt: null,
      lastPublishedAt: null,
      totalArticles: 0,
      yearsPublishing: 0,
      consistencyScore: 0,
      avgContentAgeDays: 0,
      updateRatio: 0,
    };
  }

  const now = Date.now();
  const firstDate = dates[0]!;
  const lastDate = dates[dates.length - 1]!;
  const msPerYear = 365.25 * 24 * 60 * 60 * 1000;
  const msPerDay = 24 * 60 * 60 * 1000;

  const yearsPublishing = (now - firstDate) / msPerYear;

  // Consistency: measure how evenly spaced articles are over the active period
  const consistencyScore = computeConsistencyScore(dates, firstDate, now);

  // Average content age in days
  const avgContentAgeDays =
    dates.reduce((sum, t) => sum + (now - t) / msPerDay, 0) / validCount;

  // Update ratio: how many entries have an updatedAt that differs from publishedAt
  // Only consider entries with valid publishedAt dates
  const validEntries = published.filter((e) => !isNaN(new Date(e.publishedAt).getTime()));
  const updatedCount = validEntries.filter((e) => {
    if (!e.updatedAt) return false;
    const pubT = new Date(e.publishedAt).getTime();
    const updT = new Date(e.updatedAt).getTime();
    // Consider "updated" if updatedAt is at least 1 hour after publishedAt
    return updT - pubT > 3600 * 1000;
  }).length;
  const updateRatio = validEntries.length > 0 ? updatedCount / validEntries.length : 0;

  return {
    firstPublishedAt: new Date(firstDate).toISOString(),
    lastPublishedAt: new Date(lastDate).toISOString(),
    totalArticles: validCount,
    yearsPublishing,
    consistencyScore,
    avgContentAgeDays,
    updateRatio,
  };
}

/**
 * Consistency score: divide the publishing timeline into monthly buckets.
 * Compute the coefficient of variation (stddev/mean) across buckets.
 * CV=0 → perfectly uniform → score=100. Higher CV → lower score.
 *
 * Edge cases:
 * - Only 1 article: score=50 (not zero, but not high confidence)
 * - Less than 3 months of activity: score based on rate only
 */
function computeConsistencyScore(
  sortedDates: number[],
  firstMs: number,
  nowMs: number
): number {
  if (sortedDates.length === 1) return 50;

  const msPerMonth = 30.44 * 24 * 60 * 60 * 1000;
  const totalMonths = Math.max(1, Math.round((nowMs - firstMs) / msPerMonth));

  if (totalMonths < 3) {
    // Too short to measure consistency; score by density
    const articlesPerMonth = sortedDates.length / totalMonths;
    return Math.min(100, Math.round(articlesPerMonth * 20));
  }

  // Build monthly buckets
  const buckets = new Array<number>(totalMonths).fill(0);
  for (const ts of sortedDates) {
    const monthIdx = Math.min(
      Math.floor((ts - firstMs) / msPerMonth),
      totalMonths - 1
    );
    buckets[monthIdx]!++;
  }

  const mean = sortedDates.length / totalMonths;
  const variance =
    buckets.reduce((sum, b) => sum + Math.pow(b - mean, 2), 0) / totalMonths;
  const stddev = Math.sqrt(variance);
  const cv = mean > 0 ? stddev / mean : 1;

  // CV=0 → 100, CV=2 → 0, linear clamp
  const score = Math.max(0, Math.min(100, Math.round((1 - cv / 2) * 100)));
  return score;
}

/**
 * Derive typed commitment signals from computed metrics.
 * Each signal is normalized 0-100 with a weight for the overall score.
 */
export function computeSignals(metrics: PublishingMetrics): CommitmentSignals {
  // Temporal: 10 years = perfect, logarithmic would be nicer but linear is readable
  const temporalScore = Math.min(100, Math.round(metrics.yearsPublishing * 10));

  // Consistency: direct from metrics
  const consistencyScore = metrics.consistencyScore;

  // Longevity: average content age (days). 3+ years avg age = 100.
  // Penalised if update ratio is low (stale content, not maintained).
  const maxAgeDays = 3 * 365;
  const rawLongevity = Math.min(100, Math.round((metrics.avgContentAgeDays / maxAgeDays) * 100));
  // Boost by update ratio: maintained content scores up to 20% higher
  const longevityScore = Math.min(100, Math.round(rawLongevity * (0.8 + 0.2 * metrics.updateRatio)));

  // Scale: 200 articles = 100 (logarithmic). Use log10(n+1) so 1 article > 0.
  // log10(2)/log10(201) ≈ 0.13 → score ~13 for 1 article.
  const scaleScore =
    metrics.totalArticles === 0
      ? 0
      : Math.min(100, Math.round((Math.log10(metrics.totalArticles + 1) / Math.log10(201)) * 100));

  const signal = (
    score: number,
    weight: number,
    label: string,
    explanation: string
  ): CommitmentSignal => ({ score, weight, label, explanation });

  return {
    temporal: signal(
      temporalScore,
      0.35,
      "Publishing history",
      `Site has been publishing for ${metrics.yearsPublishing.toFixed(1)} years — time invested is hard to fake.`
    ),
    consistency: signal(
      consistencyScore,
      0.30,
      "Publishing consistency",
      "Measures how regularly articles are published over time. Burst-and-abandon patterns lower this score."
    ),
    longevity: signal(
      longevityScore,
      0.20,
      "Content longevity",
      "Average age of content, adjusted for ongoing maintenance. Old, updated content signals deep commitment."
    ),
    scale: signal(
      scaleScore,
      0.15,
      "Corpus scale",
      `${metrics.totalArticles} articles published — resource investment as a proxy for commitment.`
    ),
  };
}

/**
 * Weighted average of all signal scores.
 */
export function computeOverallScore(signals: CommitmentSignals): number {
  const entries = Object.values(signals);
  const weighted = entries.reduce((sum, s) => sum + s.score * s.weight, 0);
  const totalWeight = entries.reduce((sum, s) => sum + s.weight, 0);
  return totalWeight > 0 ? Math.round(weighted / totalWeight) : 0;
}

/**
 * Generate a human-readable one-sentence summary.
 */
export function generateSummary(
  siteName: string,
  metrics: PublishingMetrics,
  overallScore: number
): string {
  if (metrics.totalArticles === 0) {
    return `${siteName || "This site"} has no published articles yet.`;
  }

  const years = metrics.yearsPublishing;
  const articles = metrics.totalArticles;
  const tier =
    overallScore >= 80 ? "high" : overallScore >= 50 ? "moderate" : "low";

  return (
    `${siteName || "This site"} has been publishing for ${years.toFixed(1)} years ` +
    `(${articles} article${articles === 1 ? "" : "s"}), earning a ${tier} commitment score of ${overallScore}/100.`
  );
}

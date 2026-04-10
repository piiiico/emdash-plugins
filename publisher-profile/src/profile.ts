/**
 * Profile builder — assembles a full PublisherTrustProfile from EmDash content data.
 *
 * This is the core computation layer: fetches articles, computes metrics,
 * derives signals, optionally submits to Commit API.
 */

import type {
  PublisherTrustProfile,
  PublisherProfileSettings,
  PublishingMetrics,
} from "./types.js";
import {
  computeMetrics,
  computeSignals,
  computeOverallScore,
  generateSummary,
} from "./metrics.js";

/** Minimal content shape from EmDash ctx.content.list() */
interface RawEntry {
  publishedAt?: string | null;
  updatedAt?: string | null;
  data?: {
    publishedAt?: string | null;
    updatedAt?: string | null;
    [key: string]: unknown;
  };
}

/**
 * Normalise raw EmDash entries to the shape metrics.ts expects.
 */
function normaliseEntries(
  raw: RawEntry[]
): Array<{ publishedAt: string; updatedAt?: string | null }> {
  return raw
    .map((e) => {
      // EmDash may put dates at the top level or inside .data
      const publishedAt = e.publishedAt ?? e.data?.publishedAt ?? null;
      const updatedAt = e.updatedAt ?? e.data?.updatedAt ?? null;
      return { publishedAt, updatedAt };
    })
    .filter((e): e is { publishedAt: string; updatedAt?: string | null } =>
      typeof e.publishedAt === "string" && e.publishedAt.length > 0
    );
}

/**
 * Build the trust profile.
 *
 * @param entries Raw content entries from EmDash ctx.content.list()
 * @param settings Plugin settings
 * @returns Full PublisherTrustProfile
 */
export function buildProfile(
  entries: RawEntry[],
  settings: PublisherProfileSettings
): PublisherTrustProfile {
  const normalised = normaliseEntries(entries);
  const metrics = computeMetrics(normalised);
  const signals = computeSignals(metrics);
  const overallScore = computeOverallScore(signals);
  const siteName = settings.siteName || "Unknown Site";
  const publisherId = settings.siteUrl || "unknown";
  const summary = generateSummary(siteName, metrics, overallScore);

  return {
    schemaVersion: "1.0",
    publisherId,
    siteName,
    computedAt: new Date().toISOString(),
    metrics,
    signals,
    overallScore,
    summary,
  };
}

/**
 * Submit the trust profile to the Commit API (fire-and-forget).
 * Swallows errors — submission failure should not break the profile endpoint.
 */
export async function submitToCommitApi(
  profile: PublisherTrustProfile,
  commitApiUrl: string,
  fetchFn: typeof fetch
): Promise<void> {
  const url = `${commitApiUrl}/v1/publisher-profiles`;
  try {
    const res = await fetchFn(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(profile),
    });
    if (!res.ok) {
      console.warn(
        `[PublisherProfile] Commit API returned ${res.status} — profile not indexed`
      );
    } else {
      console.log("[PublisherProfile] Profile submitted to Commit API.");
    }
  } catch (err) {
    console.warn("[PublisherProfile] Commit API submission failed:", err);
  }
}

/**
 * Check if a cached profile is still fresh.
 * TTL default: 1 hour (profiles change slowly).
 */
export function isFresh(computedAt: string, ttlSeconds = 3600): boolean {
  const age = (Date.now() - new Date(computedAt).getTime()) / 1000;
  return age < ttlSeconds;
}

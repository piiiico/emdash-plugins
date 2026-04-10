/**
 * Commit Trust API client for the Trust Badges plugin.
 *
 * Endpoint: GET /api/business/search?q=<entity name>
 * Returns ranked results with trust signals (temporal, financial, operational, overall).
 */

import type { CommitSearchResult, CommitBusinessResult, EntityBadgeData } from "./types.js";

const REQUEST_TIMEOUT_MS = 5000;

/**
 * Search for a single entity by name.
 * Returns the best-match result, or null if not found.
 */
export async function searchEntity(
  baseUrl: string,
  name: string
): Promise<CommitBusinessResult | null> {
  const url = `${baseUrl}/api/business/search?q=${encodeURIComponent(name)}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) {
      console.warn(`[TrustBadges] API returned ${res.status} for "${name}"`);
      return null;
    }

    const data = (await res.json()) as CommitSearchResult;
    if (!data.results || data.results.length === 0) return null;

    // Return the best match (first result — API ranks by relevance)
    return data.results[0] ?? null;
  } catch (err) {
    clearTimeout(timer);
    if ((err as Error).name === "AbortError") {
      console.warn(`[TrustBadges] Request timed out for "${name}"`);
    } else {
      console.warn(`[TrustBadges] API error for "${name}":`, err);
    }
    return null;
  }
}

/**
 * Batch-search multiple entity names.
 * Returns a map of original name → EntityBadgeData (or null if not found).
 * Applies a concurrency limit to avoid hammering the API.
 */
export async function batchSearchEntities(
  baseUrl: string,
  names: string[],
  concurrency = 3
): Promise<Map<string, EntityBadgeData | null>> {
  const results = new Map<string, EntityBadgeData | null>();
  const now = new Date().toISOString();

  // Process in chunks of `concurrency`
  for (let i = 0; i < names.length; i += concurrency) {
    const chunk = names.slice(i, i + concurrency);
    const settled = await Promise.allSettled(
      chunk.map(async (name) => {
        const result = await searchEntity(baseUrl, name);
        return { name, result };
      })
    );

    for (const outcome of settled) {
      if (outcome.status === "fulfilled") {
        const { name, result } = outcome.value;
        if (result) {
          results.set(name, mapToEntityBadge(name, result, now));
        } else {
          results.set(name, null);
        }
      }
    }
  }

  return results;
}

function mapToEntityBadge(
  query: string,
  result: CommitBusinessResult,
  cachedAt: string
): EntityBadgeData {
  return {
    query,
    name: result.name,
    orgNumber: result.orgNumber,
    isActive: result.isActive,
    yearsOperating: result.yearsOperating,
    employees: result.employees,
    location: result.location,
    signals: result.signals,
    financials: result.financials,
    cachedAt,
  };
}

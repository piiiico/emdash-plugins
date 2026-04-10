/**
 * Commit Trust API client for the Trust Badges plugin.
 *
 * Endpoint: GET /api/business/search?q=<entity name>
 * Returns ranked results with trust signals (temporal, financial, operational, overall).
 */
import type { CommitBusinessResult, EntityBadgeData } from "./types.js";
/**
 * Search for a single entity by name.
 * Returns the best-match result, or null if not found.
 */
export declare function searchEntity(baseUrl: string, name: string): Promise<CommitBusinessResult | null>;
/**
 * Batch-search multiple entity names.
 * Returns a map of original name → EntityBadgeData (or null if not found).
 * Applies a concurrency limit to avoid hammering the API.
 */
export declare function batchSearchEntities(baseUrl: string, names: string[], concurrency?: number): Promise<Map<string, EntityBadgeData | null>>;
//# sourceMappingURL=commit-api.d.ts.map
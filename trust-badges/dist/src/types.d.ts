export interface BadgePluginSettings {
    /** Commit API base URL */
    commitApiUrl: string;
    /** Minimum score to display a badge (below this = grey/no badge) */
    minScoreForBadge: number;
    /** Enable inline badge injection via client script */
    clientSideInjection: boolean;
    /** CSS selector for content containers to scan */
    contentSelectors: string;
}
export declare const DEFAULT_BADGE_SETTINGS: BadgePluginSettings;
/** Raw result from Commit search API */
export interface CommitSearchResult {
    query: string;
    count: number;
    results: Array<CommitBusinessResult>;
}
export interface CommitBusinessResult {
    orgNumber: string;
    name: string;
    foundedDate: string;
    yearsOperating: number;
    employees: number | null;
    industry: string;
    location: string;
    isBankrupt: boolean;
    isLiquidating: boolean;
    isActive: boolean;
    financials: {
        period: string;
        revenue: number;
        operatingResult: number;
        netResult: number;
        equity: number;
        totalAssets: number;
        totalDebt: number;
        equityRatio: number;
        profitMargin: number;
    } | null;
    signals: {
        temporal: number;
        financial: number;
        operational: number;
        overall: number;
    };
    summary: string;
}
/** Cached badge data stored per entity name */
export interface EntityBadgeData {
    /** Normalized entity name as searched */
    query: string;
    /** Best-match business name from registry */
    name: string;
    orgNumber: string;
    isActive: boolean;
    yearsOperating: number;
    employees: number | null;
    location: string;
    signals: CommitBusinessResult["signals"];
    financials: CommitBusinessResult["financials"];
    cachedAt: string;
}
/** Response shape from the custom /trust-badges route */
export interface BadgeLookupResponse {
    results: Record<string, EntityBadgeData | null>;
    /** Any entity names that were not found */
    notFound: string[];
    /** Any entity names that errored */
    errors: string[];
}
/** Stored in plugin storage after content:afterSave */
export interface ContentEntityCache {
    contentId: string;
    collection: string;
    entities: string[];
    cachedAt: string;
}
//# sourceMappingURL=types.d.ts.map
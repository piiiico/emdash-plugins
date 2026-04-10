/**
 * Norwegian business entity extraction.
 *
 * Adapted from commit-extension/src/content-ai.ts.
 * Extracts Norwegian legal entities and common business types
 * from plain text content.
 */
/**
 * Extract Norwegian business/organization names from free text.
 * Returns a Set of unique names, deduplicated (case-insensitive).
 */
export declare function extractEntityNames(text: string): string[];
/**
 * Strip HTML tags from a string to get plain text for entity extraction.
 */
export declare function stripHtml(html: string): string;
//# sourceMappingURL=entity-extractor.d.ts.map
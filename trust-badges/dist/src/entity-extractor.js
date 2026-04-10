/**
 * Norwegian business entity extraction.
 *
 * Adapted from commit-extension/src/content-ai.ts.
 * Extracts Norwegian legal entities and common business types
 * from plain text content.
 */
// Matches "Equinor ASA", "Aker Solutions AS", etc.
// Uses a lookbehind to avoid capturing leading sentence words.
// Requires the entity start to follow a sentence boundary, space, or punctuation —
// NOT a capital letter that's part of a preceding word.
const LEGAL_ENTITY_RE = /(?:^|[\s,;:.(["«—–])\b([A-ZÆØÅ][A-ZÆØÅa-zæøå0-9&''\-]{1,25}(?:\s+[A-ZÆØÅ][A-ZÆØÅa-zæøå0-9&''\-]{1,25}){0,3}?)\s+(AS|ANS|DA|BA|SA|NUF|ASA|KF|IKS)\b/g;
const BUSINESS_KEYWORDS_STRICT = ["bar", "pub", "grill", "hotel", "cafe"];
const BUSINESS_KEYWORDS_LOOSE = [
    "restaurant", "restauranten", "kafé", "kafe", "café", "hotell", "bakeri",
    "pizzeria", "sushi", "bistro", "kro", "spisested", "kjøkken", "matsenter",
    "mathall", "bryggeri", "vinbar", "tapasbar", "ramen", "brasserie",
];
const BUSINESS_KEYWORDS = [...BUSINESS_KEYWORDS_STRICT, ...BUSINESS_KEYWORDS_LOOSE];
const KEYWORD_RE = new RegExp(`(?:${BUSINESS_KEYWORDS.join("|")})\\s+([A-ZÆØÅ][A-ZÆØÅa-zæøå0-9\\s&''\\.\\-]{2,40}?)(?=[,\\.\\s!?\\n]|$)`, "gi");
const FALSE_POSITIVE_NAMES = new Set([
    // Norwegian sentence starters (not business names)
    "Vi", "De", "Han", "Hun", "Det", "Den", "En", "Et", "Om", "Og", "Er",
    "For", "Fra", "Til", "Med", "Mot", "Som", "Av", "På", "I",
    // English false positives
    "Chart", "Section", "The", "This", "That", "It", "Its", "My", "Your",
    "Our", "Their", "His", "Her", "There", "Here", "Now", "Then",
    "Scene", "Culture", "Style", "Guide", "List", "Top", "Best",
    "Options", "Places", "Spots", "Areas", "Types", "Ideas",
]);
/**
 * Extract Norwegian business/organization names from free text.
 * Returns a Set of unique names, deduplicated (case-insensitive).
 */
export function extractEntityNames(text) {
    const names = new Map(); // lowercase → original case
    // 1. Legal entity suffix matches (most reliable)
    let match;
    LEGAL_ENTITY_RE.lastIndex = 0;
    while ((match = LEGAL_ENTITY_RE.exec(text)) !== null) {
        const name = (match[1] + " " + match[2]).trim();
        if (name.length > 3 && !FALSE_POSITIVE_NAMES.has(match[1])) {
            names.set(name.toLowerCase(), name);
        }
    }
    // 2. Business keyword matches (Norwegian-biased)
    KEYWORD_RE.lastIndex = 0;
    while ((match = KEYWORD_RE.exec(text)) !== null) {
        const rawKeyword = match[0].split(/\s/)[0].toLowerCase();
        const name = match[1].trim();
        if (name.length < 3)
            continue;
        if (!/[A-ZÆØÅ]/.test(name[0]))
            continue;
        if (FALSE_POSITIVE_NAMES.has(name))
            continue;
        const isStrict = BUSINESS_KEYWORDS_STRICT.includes(rawKeyword);
        const hasNorwegian = /[æøåÆØÅ]/.test(name);
        const isMultiWord = name.includes(" ");
        // Loose keywords require Norwegian characters or multi-word name
        if (!isStrict && !hasNorwegian && !isMultiWord)
            continue;
        names.set(name.toLowerCase(), name);
    }
    return Array.from(names.values());
}
/**
 * Strip HTML tags from a string to get plain text for entity extraction.
 */
export function stripHtml(html) {
    return html
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&nbsp;/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}
//# sourceMappingURL=entity-extractor.js.map
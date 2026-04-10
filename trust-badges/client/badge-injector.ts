/**
 * Commit Trust Badge Injector
 *
 * Browser-side script injected by the EmDash Trust Badges plugin.
 * Scans rendered content for Norwegian business names, fetches trust data
 * from the plugin's REST API, and injects inline trust badges.
 *
 * No extension required — every reader sees trust signals automatically.
 *
 * Usage: included via EmDash plugin clientScripts, or manually:
 *   <script src="/@commit-eco/emdash-trust-badges/client/badge-injector.js"
 *           data-commit-api="https://poc-backend.amdal-dev.workers.dev"
 *           data-min-score="0"
 *           data-selectors="article, main, .prose"
 *           async></script>
 */

// ── Config from script data attributes ───────────────────────────

function getConfig() {
  const el = (document.currentScript as HTMLScriptElement | null) ??
    document.querySelector<HTMLScriptElement>('script[data-commit-api]');

  return {
    apiBase: el?.dataset.commitApi ?? "/api/plugins/trust-badges",
    minScore: parseInt(el?.dataset.minScore ?? "0", 10),
    selectors: el?.dataset.selectors ?? "article, main, .prose, .content, [data-emdash-content]",
  };
}

// ── Norwegian business name extraction ───────────────────────────
// (Mirrors entity-extractor.ts — kept self-contained for browser use)

const LEGAL_ENTITY_RE =
  /(?:^|[\s,;:.(["«—–])\b([A-ZÆØÅ][A-ZÆØÅa-zæøå0-9&''\-]{1,25}(?:\s+[A-ZÆØÅ][A-ZÆØÅa-zæøå0-9&''\-]{1,25}){0,3}?)\s+(AS|ANS|DA|BA|SA|NUF|ASA|KF|IKS)\b/g;

const LEGAL_ENTITY_PREFIXES = new Set([
  "Vi", "De", "Han", "Hun", "Det", "Den", "En", "Et", "Om", "Og", "Er",
  "For", "Fra", "Til", "Med", "Mot", "Som", "Av", "På", "I",
]);

const BUSINESS_KEYWORDS_STRICT = ["bar", "pub", "grill", "hotel", "cafe"];
const BUSINESS_KEYWORDS_LOOSE = [
  "restaurant", "restauranten", "kafé", "kafe", "café", "hotell", "bakeri",
  "pizzeria", "sushi", "bistro", "kro", "spisested", "kjøkken", "matsenter",
  "mathall", "bryggeri", "vinbar", "tapasbar", "ramen", "brasserie",
];
const ALL_KEYWORDS = [...BUSINESS_KEYWORDS_STRICT, ...BUSINESS_KEYWORDS_LOOSE];
const KEYWORD_RE = new RegExp(
  `(?:${ALL_KEYWORDS.join("|")})\\s+([A-ZÆØÅ][A-ZÆØÅa-zæøå0-9\\s&''\\.\\-]{2,40}?)(?=[,\\.\\s!?\\n]|$)`,
  "gi"
);
const FALSE_POSITIVES = new Set([
  "Chart", "Section", "The", "This", "That", "It", "Its", "My", "Your",
  "Our", "Their", "His", "Her", "There", "Here", "Now", "Then",
  "Scene", "Culture", "Style", "Guide", "List", "Top", "Best",
  "Options", "Places", "Spots", "Areas", "Types", "Ideas",
]);

function extractEntityNames(text: string): string[] {
  const names = new Map<string, string>();

  let m: RegExpExecArray | null;
  LEGAL_ENTITY_RE.lastIndex = 0;
  while ((m = LEGAL_ENTITY_RE.exec(text)) !== null) {
    const name = `${m[1]} ${m[2]}`.trim();
    if (name.length > 3 && !LEGAL_ENTITY_PREFIXES.has(m[1]!)) names.set(name.toLowerCase(), name);
  }

  KEYWORD_RE.lastIndex = 0;
  while ((m = KEYWORD_RE.exec(text)) !== null) {
    const kw = m[0].split(/\s/)[0]!.toLowerCase();
    const name = m[1]!.trim();
    if (name.length < 3 || !/[A-ZÆØÅ]/.test(name[0]!)) continue;
    if (FALSE_POSITIVES.has(name)) continue;
    const isStrict = BUSINESS_KEYWORDS_STRICT.includes(kw);
    const hasNorwegian = /[æøåÆØÅ]/.test(name);
    const isMultiWord = name.includes(" ");
    if (!isStrict && !hasNorwegian && !isMultiWord) continue;
    names.set(name.toLowerCase(), name);
  }

  return [...names.values()];
}

// ── API fetch ─────────────────────────────────────────────────────

interface EntityBadgeData {
  query: string;
  name: string;
  orgNumber: string;
  isActive: boolean;
  yearsOperating: number;
  employees: number | null;
  location: string;
  signals: { temporal: number; financial: number; operational: number; overall: number };
  financials: { revenue: number; equityRatio: number; profitMargin: number } | null;
}

async function fetchBadges(
  apiBase: string,
  names: string[]
): Promise<Map<string, EntityBadgeData | null>> {
  const params = names.map((n) => `q=${encodeURIComponent(n)}`).join("&");
  const url = `${apiBase}/trust-badges/search?${params}`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { results: Record<string, EntityBadgeData | null> };
    return new Map(Object.entries(data.results));
  } catch (err) {
    console.warn("[Commit Badges] API error:", err);
    return new Map();
  }
}

// ── Badge rendering ───────────────────────────────────────────────

function scoreColor(score: number): string {
  if (score >= 70) return "#22c55e";   // green
  if (score >= 40) return "#f59e0b";   // amber
  return "#ef4444";                     // red
}

function formatRevenue(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B NOK`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(0)}M NOK`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K NOK`;
  return `${n} NOK`;
}

function renderBadgeHtml(data: EntityBadgeData): string {
  const score = data.signals.overall;
  const color = scoreColor(score);
  const statusIcon = data.isActive ? "✓" : "✗";
  const statusLabel = data.isActive ? "Active" : "Inactive";

  const tooltipLines: string[] = [
    `<strong>${escHtml(data.name)}</strong>`,
    `Org.nr: ${data.orgNumber}`,
    `${statusIcon} ${statusLabel} · ${data.yearsOperating.toFixed(0)} years`,
    data.employees ? `${data.employees.toLocaleString()} employees` : "",
    data.location ? escHtml(data.location.split(",")[0] ?? data.location) : "",
    ``,
    `<span class="commit-signals">`,
    `  ⏱ ${data.signals.temporal}/100 longevity`,
    `  💰 ${data.signals.financial}/100 financial`,
    `  ⚙ ${data.signals.operational}/100 operational`,
    `</span>`,
    data.financials?.revenue
      ? `Revenue: ${formatRevenue(data.financials.revenue)}`
      : "",
  ].filter(Boolean);

  const tooltip = tooltipLines.join("<br>");

  return `<span class="commit-badge-wrap" data-commit-badge>
    <span class="commit-badge" style="--commit-color:${color}" title="${escHtml(data.name)} — Trust score: ${score}/100" aria-label="Commit trust score ${score} out of 100">
      <svg class="commit-badge-icon" width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
        <circle cx="5" cy="5" r="4" stroke="${color}" stroke-width="1.5"/>
        <path d="M3 5.2l1.2 1.2L7 3.5" stroke="${color}" stroke-width="1.2" stroke-linecap="round"/>
      </svg>
      <span class="commit-badge-score">${score}</span>
    </span>
    <span class="commit-badge-tooltip" role="tooltip">${tooltip}</span>
  </span>`;
}

function escHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ── DOM text-node walking ─────────────────────────────────────────

/**
 * Walk text nodes inside `container` and wrap every occurrence of
 * each name in `badgeMap` with an inline badge.
 *
 * Uses TreeWalker for efficiency — avoids touching script/style nodes.
 */
function injectBadges(
  container: Element,
  badgeMap: Map<string, EntityBadgeData>,
  minScore: number
): void {
  // Sort names longest-first to avoid partial overlaps
  const names = [...badgeMap.keys()].sort((a, b) => b.length - a.length);
  if (names.length === 0) return;

  // Build a single alternation regex (case-insensitive)
  const escaped = names.map((n) =>
    n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  );
  const pattern = new RegExp(`(${escaped.join("|")})`, "gi");

  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      // Skip script, style, already-badged elements
      const tag = parent.tagName.toLowerCase();
      if (tag === "script" || tag === "style" || tag === "noscript") {
        return NodeFilter.FILTER_REJECT;
      }
      if (parent.closest("[data-commit-badge]")) {
        return NodeFilter.FILTER_REJECT;
      }
      // Only process nodes that contain a potential match
      if (!pattern.test(node.textContent ?? "")) return NodeFilter.FILTER_SKIP;
      pattern.lastIndex = 0;
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  const nodesToProcess: Text[] = [];
  let node: Node | null;
  while ((node = walker.nextNode())) {
    nodesToProcess.push(node as Text);
  }

  for (const textNode of nodesToProcess) {
    const text = textNode.textContent ?? "";
    pattern.lastIndex = 0;

    const parts: (string | Node)[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(text)) !== null) {
      const matchedText = match[0];
      const badgeData = badgeMap.get(matchedText.toLowerCase());

      // Push text before the match
      if (match.index > lastIndex) {
        parts.push(text.slice(lastIndex, match.index));
      }

      if (badgeData && badgeData.signals.overall >= minScore) {
        // Inject the entity text + badge
        const wrapper = document.createElement("span");
        wrapper.setAttribute("data-commit-entity", matchedText);
        wrapper.innerHTML = escHtml(matchedText) + renderBadgeHtml(badgeData);
        parts.push(wrapper);
      } else {
        // Below threshold or not found — keep plain text
        parts.push(matchedText);
      }

      lastIndex = match.index + matchedText.length;
    }

    if (parts.length === 0) continue;

    // Push remaining text
    if (lastIndex < text.length) {
      parts.push(text.slice(lastIndex));
    }

    // Replace text node with processed fragments
    const fragment = document.createDocumentFragment();
    for (const part of parts) {
      if (typeof part === "string") {
        fragment.appendChild(document.createTextNode(part));
      } else {
        fragment.appendChild(part);
      }
    }
    textNode.parentNode?.replaceChild(fragment, textNode);
  }
}

// ── Styles ────────────────────────────────────────────────────────

function injectStyles(): void {
  if (document.getElementById("commit-badge-styles")) return;

  const style = document.createElement("style");
  style.id = "commit-badge-styles";
  style.textContent = `
    /* Commit Trust Badge */
    .commit-badge-wrap {
      display: inline;
      position: relative;
    }
    .commit-badge {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      margin-left: 3px;
      padding: 1px 5px;
      border-radius: 10px;
      border: 1px solid var(--commit-color, #22c55e);
      font-size: 0.7em;
      font-family: ui-monospace, monospace;
      font-weight: 600;
      color: var(--commit-color, #22c55e);
      background: color-mix(in srgb, var(--commit-color, #22c55e) 8%, transparent);
      cursor: pointer;
      vertical-align: middle;
      line-height: 1.4;
      white-space: nowrap;
      transition: background 0.15s;
    }
    .commit-badge:hover {
      background: color-mix(in srgb, var(--commit-color, #22c55e) 18%, transparent);
    }
    .commit-badge-icon {
      flex-shrink: 0;
    }
    .commit-badge-score {
      font-variant-numeric: tabular-nums;
    }
    /* Tooltip */
    .commit-badge-tooltip {
      display: none;
      position: absolute;
      bottom: calc(100% + 6px);
      left: 0;
      min-width: 200px;
      max-width: 280px;
      background: #1a1a2e;
      color: #e2e8f0;
      font-size: 0.75rem;
      font-family: ui-sans-serif, system-ui, sans-serif;
      font-weight: normal;
      line-height: 1.5;
      padding: 10px 12px;
      border-radius: 8px;
      box-shadow: 0 8px 24px rgba(0,0,0,0.4);
      z-index: 9999;
      pointer-events: none;
      white-space: normal;
    }
    .commit-badge-tooltip .commit-signals {
      display: block;
      margin-top: 4px;
      opacity: 0.8;
      font-size: 0.7rem;
    }
    .commit-badge-wrap:hover .commit-badge-tooltip,
    .commit-badge-wrap:focus-within .commit-badge-tooltip {
      display: block;
    }
    /* Dark mode */
    @media (prefers-color-scheme: light) {
      .commit-badge-tooltip {
        background: #fff;
        color: #1a202c;
        box-shadow: 0 8px 24px rgba(0,0,0,0.15), 0 0 0 1px rgba(0,0,0,0.08);
      }
    }
    /* Respect reduced motion */
    @media (prefers-reduced-motion: reduce) {
      .commit-badge { transition: none; }
    }
  `;
  document.head.appendChild(style);
}

// ── Boot ──────────────────────────────────────────────────────────

async function init(): Promise<void> {
  const config = getConfig();

  // Find content containers
  const selectors = config.selectors.split(",").map((s) => s.trim()).filter(Boolean);
  const containers: Element[] = [];
  for (const sel of selectors) {
    try {
      containers.push(...document.querySelectorAll(sel));
    } catch { /* invalid selector */ }
  }
  if (containers.length === 0) return;

  // Extract entity names from all content text
  const allText = containers.map((c) => c.textContent ?? "").join("\n");
  const entityNames = extractEntityNames(allText);
  if (entityNames.length === 0) return;

  // Inject styles before fetching (badge appears fast once data arrives)
  injectStyles();

  // Fetch trust data in batches of 15
  const BATCH_SIZE = 15;
  const badgeMap = new Map<string, EntityBadgeData>();

  for (let i = 0; i < entityNames.length; i += BATCH_SIZE) {
    const batch = entityNames.slice(i, i + BATCH_SIZE);
    const results = await fetchBadges(config.apiBase, batch);
    for (const [name, data] of results) {
      if (data) badgeMap.set(name.toLowerCase(), data);
    }
  }

  if (badgeMap.size === 0) return;

  console.log(`[Commit Badges] Injecting badges for: ${[...badgeMap.keys()].join(", ")}`);

  // Inject badges into each content container
  for (const container of containers) {
    injectBadges(container, badgeMap, config.minScore);
  }
}

// Run after DOM is ready
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => init());
} else {
  // DOM already ready (async script loaded after parse)
  init();
}

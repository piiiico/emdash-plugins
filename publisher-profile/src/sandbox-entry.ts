/**
 * Publisher Trust Profile — EmDash Plugin
 *
 * Computes and exposes a commitment-based trust profile for the site itself.
 *
 * The publisher's behavioral track record IS a commitment:
 *   - Years publishing = time invested (hard to fake)
 *   - Consistent cadence = sustained effort, not a burst
 *   - Maintained content = ongoing investment in accuracy
 *   - Corpus scale = resources committed
 *
 * Two access points:
 *   1. REST endpoint at /trust-profile — for agent queries (machine-readable)
 *   2. Astro component PublisherTrustWidget.astro — for human visitors
 *   3. Admin widget — for site operators
 *
 * Cache strategy: profile is computed once per hour and cached in plugin storage.
 * Recompute is triggered by content:afterSave to keep the cache warm.
 */

import { definePlugin } from "emdash";
import { buildProfile, submitToCommitApi, isFresh } from "./profile.js";
import { DEFAULT_SETTINGS } from "./types.js";
import type {
  PublisherProfileSettings,
  PublisherTrustProfile,
  ProfileSnapshot,
} from "./types.js";

const CACHE_KEY = "publisher-trust-profile-v1";
const CACHE_TTL_SECONDS = 3600; // 1 hour

export default definePlugin({
  id: "@commit-eco/emdash-publisher-profile",
  version: "0.1.0",
  capabilities: ["read:content"],

  storage: {
    profileCache: {
      indexes: ["computedAt"],
    },
  },

  admin: {
    entry: "@commit-eco/emdash-publisher-profile/admin",
    settingsSchema: {
      siteName: {
        type: "string",
        label: "Site Name",
        default: DEFAULT_SETTINGS.siteName,
        description: "Human-readable name for this publisher (shown in the profile)",
      },
      siteUrl: {
        type: "string",
        label: "Site URL",
        default: DEFAULT_SETTINGS.siteUrl,
        description: "Canonical URL for this site — used as the publisher ID",
      },
      commitApiUrl: {
        type: "string",
        label: "Commit API URL (optional)",
        default: "",
        description:
          "If set, the profile is submitted to the Commit API for cross-site indexing",
      },
      profileEndpointPath: {
        type: "string",
        label: "Profile Endpoint Path",
        default: DEFAULT_SETTINGS.profileEndpointPath,
        description: "URL path for the public trust profile endpoint (e.g. /trust-profile)",
      },
      includedCollections: {
        type: "string",
        label: "Included Collections",
        default: DEFAULT_SETTINGS.includedCollections,
        description:
          "Comma-separated collection names to include in article counting, or * for all",
      },
      showAdminWidget: {
        type: "boolean",
        label: "Show Admin Widget",
        default: DEFAULT_SETTINGS.showAdminWidget,
        description: "Show the Publisher Trust widget in the admin dashboard",
      },
    },
    widgets: [{ id: "publisher-trust-overview", title: "Publisher Trust", size: "half" }],
    pages: [{ path: "/publisher-profile", label: "Publisher Profile", icon: "fingerprint" }],
  },

  hooks: {
    /**
     * Warm the cache on install so the first visitor doesn't trigger a cold compute.
     */
    "plugin:install": {
      handler: async (_event, ctx) => {
        const settings = ctx.settings as PublisherProfileSettings;
        await refreshProfile(ctx, settings);
      },
    },

    /**
     * Invalidate + refresh the cache whenever content is saved.
     * Using afterSave (async) so it never blocks the write path.
     */
    "content:afterSave": {
      priority: 10,
      errorPolicy: "continue",
      handler: async (_event, ctx) => {
        const settings = ctx.settings as PublisherProfileSettings;
        // Invalidate cache and recompute asynchronously
        await refreshProfile(ctx, settings);
      },
    },
  },

  routes: {
    /**
     * GET /trust-profile
     *
     * Machine-readable trust profile for agent consumption.
     * Returns a PublisherTrustProfile JSON object.
     *
     * Cache-Control: 1 hour (profile changes slowly)
     *
     * Example usage by an agent:
     *   const profile = await fetch("https://example.com/trust-profile").then(r => r.json());
     *   if (profile.overallScore < 60) skip("low publisher trust");
     */
    "trust-profile": {
      handler: async (ctx) => {
        const profile = await getCachedOrFresh(ctx, ctx.settings as PublisherProfileSettings);
        return new Response(JSON.stringify(profile, null, 2), {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
            "Access-Control-Allow-Origin": "*", // agents from any origin can query
            "X-Publisher-Trust-Score": String(profile.overallScore),
          },
        });
      },
    },

    /**
     * GET /trust-profile/summary
     *
     * Lightweight summary endpoint — just the score and key signals.
     * Useful for agents that want a quick trust check without the full payload.
     */
    "trust-profile/summary": {
      handler: async (ctx) => {
        const profile = await getCachedOrFresh(ctx, ctx.settings as PublisherProfileSettings);
        const summary = {
          publisherId: profile.publisherId,
          siteName: profile.siteName,
          overallScore: profile.overallScore,
          summary: profile.summary,
          computedAt: profile.computedAt,
          signals: Object.fromEntries(
            Object.entries(profile.signals).map(([key, signal]) => [
              key,
              { score: signal.score, label: signal.label },
            ])
          ),
        };
        return new Response(JSON.stringify(summary, null, 2), {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": "public, max-age=3600",
            "Access-Control-Allow-Origin": "*",
            "X-Publisher-Trust-Score": String(profile.overallScore),
          },
        });
      },
    },
  },
});

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

async function getCachedOrFresh(
  ctx: Parameters<Parameters<typeof definePlugin>[0]["hooks"]["plugin:install"]["handler"]>[1],
  settings: PublisherProfileSettings
): Promise<PublisherTrustProfile> {
  // Try cache first
  const cached = await ctx.storage.profileCache.get(CACHE_KEY) as ProfileSnapshot | null;
  if (cached && isFresh(cached.computedAt, CACHE_TTL_SECONDS)) {
    return cached.profile;
  }
  // Recompute
  return refreshProfile(ctx, settings);
}

async function refreshProfile(
  ctx: Parameters<Parameters<typeof definePlugin>[0]["hooks"]["plugin:install"]["handler"]>[1],
  settings: PublisherProfileSettings
): Promise<PublisherTrustProfile> {
  // Fetch all content entries
  const collections = resolveCollections(settings.includedCollections);
  let allEntries: unknown[] = [];

  if (collections === null) {
    // All collections — list without a filter
    const result = await ctx.content.list({ limit: 10000 });
    allEntries = result.entries ?? [];
  } else {
    // Specific collections
    for (const collection of collections) {
      const result = await ctx.content.list({ collection, limit: 10000 });
      allEntries = allEntries.concat(result.entries ?? []);
    }
  }

  const profile = buildProfile(allEntries as never, settings);

  // Persist to cache
  const snapshot: ProfileSnapshot = {
    id: CACHE_KEY,
    computedAt: profile.computedAt,
    profile,
    ttlSeconds: CACHE_TTL_SECONDS,
  };
  await ctx.storage.profileCache.set(CACHE_KEY, snapshot);

  // Optionally submit to Commit API (fire-and-forget)
  if (settings.commitApiUrl) {
    void submitToCommitApi(profile, settings.commitApiUrl, fetch);
  }

  return profile;
}

/**
 * Parse includedCollections setting.
 * Returns null for "all collections", or a string array for specific ones.
 */
function resolveCollections(setting: string): string[] | null {
  const trimmed = setting.trim();
  if (trimmed === "*" || trimmed === "") return null;
  return trimmed.split(",").map((s) => s.trim()).filter(Boolean);
}

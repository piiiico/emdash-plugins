/**
 * Plugin Descriptor — runs at build time in Vite, imported in astro.config.mjs.
 *
 * Usage:
 *   // astro.config.mjs
 *   import { publisherProfile } from "@commit-eco/emdash-publisher-profile/descriptor";
 *
 *   export default defineConfig({
 *     integrations: [
 *       emdash({
 *         plugins: [
 *           publisherProfile({
 *             siteName: "Acme Blog",
 *             siteUrl: "https://acme.com",
 *             commitApiUrl: "https://api.commit.dev",
 *           })
 *         ]
 *       })
 *     ]
 *   });
 */

import type { PublisherProfileSettings } from "./types.js";
import { DEFAULT_SETTINGS } from "./types.js";

export type PublisherProfileOptions = Partial<PublisherProfileSettings>;

export function publisherProfile(options: PublisherProfileOptions = {}) {
  const settings: PublisherProfileSettings = { ...DEFAULT_SETTINGS, ...options };

  const capabilities: string[] = ["read:content"];
  const allowedHosts: string[] = [];

  if (settings.commitApiUrl) {
    capabilities.push("network:fetch");
    allowedHosts.push(new URL(settings.commitApiUrl).hostname);
  }

  return {
    id: "@commit-eco/emdash-publisher-profile",
    version: "0.1.0",
    format: "native" as const, // needs custom route for the profile endpoint
    entrypoint: "@commit-eco/emdash-publisher-profile",
    adminEntry: "@commit-eco/emdash-publisher-profile/admin",
    componentsEntry: "@commit-eco/emdash-publisher-profile/astro",

    capabilities,
    allowedHosts: allowedHosts.length > 0 ? allowedHosts : undefined,

    storage: {
      // Single-row profile cache
      profileCache: {
        indexes: ["computedAt"],
      },
    },

    adminPages: [
      {
        path: "/publisher-profile",
        label: "Publisher Profile",
        icon: "fingerprint",
      },
    ],

    adminWidgets: settings.showAdminWidget
      ? [
          {
            id: "publisher-trust-overview",
            title: "Publisher Trust",
            size: "half" as const,
          },
        ]
      : [],

    options: settings,
  };
}

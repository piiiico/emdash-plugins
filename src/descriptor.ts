/**
 * Plugin Descriptor — runs at build time in Vite, imported in astro.config.mjs.
 *
 * Usage:
 *   // astro.config.mjs
 *   import { commitTrust } from "@commit-eco/emdash-trust/descriptor";
 *
 *   export default defineConfig({
 *     integrations: [
 *       emdash({
 *         plugins: [
 *           commitTrust({
 *             trustThreshold: 60,
 *             blockUnknownAgents: true,
 *           })
 *         ]
 *       })
 *     ]
 *   });
 */

import type { PluginSettings } from "./types.js";
import { DEFAULT_SETTINGS } from "./types.js";

export type CommitTrustOptions = Partial<PluginSettings>;

export function commitTrust(options: CommitTrustOptions = {}) {
  const settings = { ...DEFAULT_SETTINGS, ...options };

  return {
    id: "@commit-eco/emdash-trust",
    version: "0.1.0",
    format: "native" as const, // trusted plugin — needs custom routes
    entrypoint: "@commit-eco/emdash-trust",
    adminEntry: "@commit-eco/emdash-trust/admin",

    capabilities: [
      "read:content",
      "network:fetch:any",
    ] as string[],

    // advisory (native plugins aren't sandboxed, but be explicit)
    allowedHosts: [
      new URL(settings.commitApiUrl).hostname,
    ],

    storage: {
      trustChecks: {
        indexes: ["agentId", "checkedAt", "pass"],
      },
      attestationQueue: {
        indexes: ["status", "createdAt"],
      },
    },

    adminPages: [
      { path: "/trust-dashboard", label: "Trust Dashboard", icon: "shield" },
    ],

    adminWidgets: [
      { id: "trust-overview", title: "Agent Trust", size: "half" as const },
      { id: "recent-blocks", title: "Recent Blocks", size: "half" as const },
    ],

    options: settings,
  };
}

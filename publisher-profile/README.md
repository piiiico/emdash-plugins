# @commit-eco/emdash-publisher-profile

**Publisher Trust Profile** for [EmDash CMS](https://emdashcms.com) — commitment-based trust signals for the site itself.

The publisher's behavioral track record **is** a commitment.
Consistent publishing over years, maintained content, and corpus scale are all skin-in-the-game signals that are hard to fake.
This plugin makes those signals legible — to both human visitors and AI agents.

## What it does

1. **REST endpoint** `/trust-profile` — machine-readable JSON profile for agent consumption
2. **Astro component** `PublisherTrustWidget` — human-readable badge/widget for your site
3. **Admin widget** — commitment signals in the EmDash dashboard
4. **Optional Commit API submission** — cross-site indexing via the Commit trust network

## Commitment signals

| Signal | Measures | Weight |
|---|---|---|
| **Publishing history** | Years active (10 years = max) | 35% |
| **Consistency** | Cadence uniformity — burst-and-abandon lowers score | 30% |
| **Content longevity** | Average content age × maintenance rate | 20% |
| **Corpus scale** | Article count, log-scaled (200+ = max) | 15% |

Overall score: 0–100 weighted average. Agents can use this as a single trust threshold.

## Install

```bash
npm install @commit-eco/emdash-publisher-profile
```

```js
// astro.config.mjs
import { publisherProfile } from "@commit-eco/emdash-publisher-profile/descriptor";

export default defineConfig({
  integrations: [
    emdash({
      plugins: [
        publisherProfile({
          siteName: "My Blog",
          siteUrl: "https://myblog.com",
          // Optional: submit to Commit API for cross-site indexing
          commitApiUrl: "https://api.commit.dev",
        })
      ]
    })
  ]
});
```

## Agent usage

Agents can query the endpoint before deciding to consume or cite content:

```js
const res = await fetch("https://myblog.com/trust-profile");
const profile = await res.json();

if (profile.overallScore < 60) {
  console.warn("Low publisher trust — skipping citation");
} else {
  // cite content
}
```

Quick check via HTTP header (no JSON parsing needed):

```bash
curl -I https://myblog.com/trust-profile
# X-Publisher-Trust-Score: 78
```

Lightweight summary endpoint:

```
GET /trust-profile/summary
```

## Astro widget

```astro
---
import PublisherTrustWidget from "@commit-eco/emdash-publisher-profile/astro/PublisherTrustWidget.astro";
---

<!-- Full widget -->
<PublisherTrustWidget />

<!-- Compact badge -->
<PublisherTrustWidget compact />
```

## Why this matters

When content becomes free (AI floods the information layer), **commitment becomes scarce**.
A publisher's track record — time invested, consistency, ongoing maintenance — is the new signal for source quality.

This plugin makes that signal:
- **Verifiable** — computed from actual publishing dates, not declarations
- **Machine-readable** — agents can query it before deciding to consume or cite
- **Indexed** — optionally submitted to the Commit trust network for cross-site discovery

---

Part of the [Commit](https://commit.dev) trust protocol ecosystem.

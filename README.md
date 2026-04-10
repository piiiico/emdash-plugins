# @commit-eco/emdash-trust

**L4 Trust Gate for EmDash CMS**

TAP tells you who the agent is. x402 tells you it paid. **Commit tells you whether to trust it.**

This plugin sits at the boundary between the L3 stack (identity + payment) and L4 governance, gating content mutations on behavioral trust scores — and logging each action to build the agent's trust profile over time.

---

## The L4 Thesis (3 sentences)

The L3 stack (TAP for identity, x402 for payment, MCP for protocol) answers "who is this agent and has it paid?" L4 governance answers the harder question: "given everything this agent has *done*, should I trust it with this operation?" Commit computes that answer from behavioral commitment signals — actions that required real cost — and exposes it as a trust score any platform can gate on.

---

## What the Plugin Does

### 1. Agent Trust Gate (`content:beforeSave` / `content:beforeDelete`)

Before any content mutation, the plugin:
1. Resolves the agent's identity from content metadata or request context
2. Calls the Commit Trust API to get the agent's behavioral trust score (0–100)
3. Compares against a configurable threshold
4. **Blocks the save** if trust is insufficient — or logs it in log-only mode

### 2. Behavioral Logging (`content:afterSave` / `content:afterDelete`)

After each successful mutation, the plugin emits a behavioral commitment event to Commit. These accumulate into the agent's trust profile — an honest account of what it has actually done, not what it claims.

### 3. Commitment Relay (custom route)

`POST /_emdash/plugins/@commit-eco/emdash-trust/commitment-relay`

Authenticated humans (optionally World ID verified) can contribute behavioral signals: visits, return visits, conversions. "N verified humans returned M times" is trust data agents can't fake.

### 4. x402 Payment Signal (custom route)

`POST /_emdash/plugins/@commit-eco/emdash-trust/x402-signal`

Site builders call this after a successful x402 payment. A payment is the strongest L3 commitment signal — the agent had real value at stake. Commit weights these heavily in trust computation.

### 5. Trust Status Query (custom route)

`GET /_emdash/plugins/@commit-eco/emdash-trust/trust-status?agent=<id>`

Call this in Astro page code before `x402.enforce()` to add a trust layer on top of payment:

```astro
---
// In your Astro page
const trustRes = await fetch(
  new URL("/_emdash/plugins/@commit-eco/emdash-trust/trust-status", Astro.url) +
  `?agent=${agentId}`
);
const { pass, score } = await trustRes.json();
if (!pass) return new Response("Agent trust score insufficient", { status: 403 });

// Now gate on payment
const payment = await Astro.locals.x402.enforce(Astro.request, { price: "$0.01" });
if (payment instanceof Response) return payment;

// Log the payment as a commitment signal
await fetch("/_emdash/plugins/@commit-eco/emdash-trust/x402-signal", {
  method: "POST",
  body: JSON.stringify({ agentId, amount: "0.01", network: "eip155:8453" }),
});
---
```

---

## Installation

```bash
npm install @commit-eco/emdash-trust
```

```js
// astro.config.mjs
import { emdash } from "emdash/astro";
import { commitTrust } from "@commit-eco/emdash-trust/descriptor";

export default defineConfig({
  integrations: [
    emdash({
      plugins: [
        commitTrust({
          trustThreshold: 60,        // Block agents below 60/100
          blockUnknownAgents: true,  // Block agents not in Commit
          humanBypass: true,         // Don't gate human editors
          logOnly: false,            // Enforce, don't just log
          collections: "*",          // Gate all collections
        }),
      ],
    }),
  ],
});
```

---

## Demo Mode

Run the full trust gradient without a live EmDash instance or real Commit API data:

```bash
bun /workspace/commit-emdash-plugin/demo/trust-demo.ts
```

The script drives three pre-seeded agents through `checkAgentTrust()` and prints colored results:

| Agent | Score | Outcome | What it demonstrates |
|---|---|---|---|
| `agent-alpha` | 82 | ✓ PASS | Trusted agent — above the default threshold of 50 |
| `agent-beta` | 31 | ✗ BLOCK | Low-trust agent — below threshold, reason: `BELOW_THRESHOLD` |
| `agent-unknown` | (live API) | ✗ BLOCK | Unknown agent — not in `demoAgents`, hits Commit API or returns `ENTITY_NOT_FOUND` |

Scores for `agent-alpha` and `agent-beta` come from the `demoAgents` config — no API call is made. `agent-unknown` falls through to the real Commit API, showing how the plugin behaves for unregistered agents.

**Enabling demo mode in your plugin config:**

```js
commitTrust({
  trustThreshold: 50,
  blockUnknownAgents: true,
  demoAgents: {
    "agent-alpha": 82,  // trusted
    "agent-beta": 31,   // blocked
  },
})
```

Any agent ID in `demoAgents` gets its synthetic score returned directly; all other agents hit the live API. Remove `demoAgents` (or set it to `{}`) to use live Commit data for all agents.

---

## Configuration

| Setting | Type | Default | Description |
|---|---|---|---|
| `commitApiUrl` | string | `https://poc-backend.amdal-dev.workers.dev` | Commit API base URL |
| `trustThreshold` | number | `50` | Minimum score (0–100) to allow mutations |
| `blockUnknownAgents` | boolean | `true` | Block agents not found in Commit |
| `humanBypass` | boolean | `true` | Skip checks for human editors |
| `logOnly` | boolean | `false` | Log results without blocking |
| `collections` | string | `"*"` | Comma-separated collections, or `*` |
| `demoAgents` | object | `undefined` | Synthetic scores by agent ID — bypasses live API for matched IDs |

---

## Agent Identity

The plugin resolves agent identity in priority order:

1. **`_commitAgentId` field** in content metadata (agent self-declares)
2. **`ctx.user.id`** from EmDash session context
3. **Bearer token prefix** from Authorization header (first 16 chars)
4. **`creator` / `author` field** in content

For strongest security, agents should include `_commitAgentId` in their content payloads and be registered in the Commit entity registry.

---

## L3 ↔ L4 Integration Map

```
Agent Request
  │
  ├── TAP headers?  →  "Who is this agent?"      (L3 Identity)
  ├── x402 payment? →  "Did this agent pay?"     (L3 Payment)
  ├── MCP call?     →  "What does it want?"      (L3 Protocol)
  │
  └── Commit score? →  "Should I trust it?"      (L4 Governance)
                         ↑ THIS PLUGIN
```

---

## Architecture Notes

**Why `format: "native"`?**
This plugin needs custom REST routes (`trust-status`, `commitment-relay`, `x402-signal`) which are only available to trusted/native plugins. Sandboxed plugins cannot define routes.

**Why `content:beforeSave` and not MCP interception?**
EmDash's MCP server is not extensible via plugins — tools are hardcoded. The `content:beforeSave` hook is the natural enforcement point: it fires for all content mutations regardless of origin (MCP, admin UI, API), making it the correct L4 gate.

**Fail-open by default**
If the Commit API is unreachable, the plugin allows mutations but logs the failure. Set `logOnly: false` and monitor the audit log. Trust gate failures are recorded in `ctx.storage.trustChecks`.

---

## Roadmap

- [ ] World ID verification in commitment-relay (currently stub)
- [ ] Attestation queue retry worker (currently logs only)
- [ ] Webhook receiver for Commit-pushed trust score updates
- [ ] Batch trust check for page rendering (N+1 avoidance)
- [ ] Agent registry UI in admin dashboard
- [ ] Real-time block notifications (EmDash webhooks out)

---

## License

MIT — Commit Protocol, 2026

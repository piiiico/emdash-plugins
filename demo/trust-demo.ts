/**
 * Commit Trust Gate — Live Demo Script
 *
 * Demonstrates the full trust gradient without a running EmDash instance.
 * Uses demo mode (demoAgents config) to simulate the Commit API.
 *
 * Run: bun /workspace/commit-emdash-plugin/demo/trust-demo.ts
 */

import { checkAgentTrust } from "../src/commit-api.js";
import type { PluginSettings } from "../src/types.js";

// Demo settings: three pre-seeded agents across the trust gradient
const settings: Pick<PluginSettings, "commitApiUrl" | "trustThreshold" | "blockUnknownAgents" | "demoAgents"> = {
  commitApiUrl: "https://poc-backend.amdal-dev.workers.dev",
  trustThreshold: 50,
  blockUnknownAgents: true,
  demoAgents: {
    "agent-alpha": 82, // trusted — above threshold
    "agent-beta": 31,  // blocked — below threshold
    // agent-unknown is deliberately absent → hits API / ENTITY_NOT_FOUND
  },
};

const AGENTS = [
  { id: "agent-alpha",   expected: "PASS",              label: "High-trust agent (score 82)" },
  { id: "agent-beta",    expected: "BLOCK",             label: "Low-trust agent (score 31)" },
  { id: "agent-unknown", expected: "BLOCK/NOT_FOUND",   label: "Unknown agent (not in demoAgents)" },
];

const GREEN  = "\x1b[32m";
const RED    = "\x1b[31m";
const YELLOW = "\x1b[33m";
const BLUE   = "\x1b[34m";
const RESET  = "\x1b[0m";
const BOLD   = "\x1b[1m";

function statusColor(pass: boolean) {
  return pass ? GREEN : RED;
}

function statusLabel(pass: boolean) {
  return pass ? `${GREEN}✓ PASS${RESET}` : `${RED}✗ BLOCK${RESET}`;
}

function scoreBar(score: number, threshold: number): string {
  const width = 20;
  const filled = Math.round((score / 100) * width);
  const bar = "█".repeat(filled) + "░".repeat(width - filled);
  const color = score >= threshold ? GREEN : RED;
  return `${color}[${bar}]${RESET} ${score}/100`;
}

console.log();
console.log(`${BOLD}${BLUE}Commit Trust Gate — Demo${RESET}`);
console.log(`${"─".repeat(60)}`);
console.log(`Threshold: ${settings.trustThreshold}/100  |  blockUnknownAgents: ${settings.blockUnknownAgents}`);
console.log(`${"─".repeat(60)}`);
console.log();

let passed = 0;
let blocked = 0;

for (const agent of AGENTS) {
  console.log(`${BOLD}Agent: ${agent.id}${RESET}  (${agent.label})`);

  const result = await checkAgentTrust(agent.id, settings);

  console.log(`  Status:   ${statusLabel(result.pass)}`);
  console.log(`  Score:    ${scoreBar(result.score >= 0 ? result.score : 0, result.threshold)}`);
  console.log(`  Threshold: ${result.threshold}/100`);

  if (result.reason) {
    const reasonColor = result.reason === "ENTITY_NOT_FOUND" ? YELLOW : RED;
    console.log(`  Reason:   ${reasonColor}${result.reason}${RESET}`);
  }

  console.log(`  Checked:  ${result.checkedAt}`);
  console.log();

  if (result.pass) passed++;
  else blocked++;
}

console.log(`${"─".repeat(60)}`);
console.log(`${BOLD}Summary:${RESET}  ${GREEN}${passed} PASSED${RESET}  ·  ${RED}${blocked} BLOCKED${RESET}  ·  ${AGENTS.length} total`);
console.log();
console.log(`${BLUE}L3 tells you who the agent is. Commit tells you whether to trust it.${RESET}`);
console.log();

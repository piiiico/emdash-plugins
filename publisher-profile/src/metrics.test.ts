/**
 * Tests for publisher trust profile metrics computation.
 */

import { describe, it, expect } from "bun:test";
import { computeMetrics, computeSignals, computeOverallScore, generateSummary } from "./metrics.js";

// Helper: generate N articles evenly spread over `years` years
function uniformArticles(count: number, years: number) {
  const now = Date.now();
  const start = now - years * 365.25 * 24 * 60 * 60 * 1000;
  return Array.from({ length: count }, (_, i) => ({
    publishedAt: new Date(start + (i / count) * (now - start)).toISOString(),
  }));
}

describe("computeMetrics", () => {
  it("returns zeros for empty input", () => {
    const m = computeMetrics([]);
    expect(m.totalArticles).toBe(0);
    expect(m.yearsPublishing).toBe(0);
    expect(m.consistencyScore).toBe(0);
  });

  it("handles a single article", () => {
    const m = computeMetrics([{ publishedAt: new Date(Date.now() - 1e9).toISOString() }]);
    expect(m.totalArticles).toBe(1);
    expect(m.yearsPublishing).toBeGreaterThan(0);
    expect(m.consistencyScore).toBe(50); // single article gets neutral score
  });

  it("computes years correctly", () => {
    const twoYearsAgo = new Date(Date.now() - 2 * 365.25 * 24 * 60 * 60 * 1000).toISOString();
    const now = new Date().toISOString();
    const m = computeMetrics([
      { publishedAt: twoYearsAgo },
      { publishedAt: now },
    ]);
    expect(m.yearsPublishing).toBeGreaterThan(1.9);
    expect(m.yearsPublishing).toBeLessThan(2.1);
  });

  it("uniform publishing gives high consistency score", () => {
    const articles = uniformArticles(50, 3);
    const m = computeMetrics(articles);
    // Uniform distribution should score above 60
    expect(m.consistencyScore).toBeGreaterThan(60);
  });

  it("burst-and-abandon gives low consistency score", () => {
    // 50 articles in the first month, nothing after
    const start = Date.now() - 3 * 365.25 * 24 * 60 * 60 * 1000;
    const articles = Array.from({ length: 50 }, (_, i) => ({
      publishedAt: new Date(start + i * 1000 * 60 * 60).toISOString(), // 1h apart, all in first 50h
    }));
    const m = computeMetrics(articles);
    expect(m.consistencyScore).toBeLessThan(60);
  });

  it("computes update ratio correctly", () => {
    const baseTime = Date.now() - 1e9;
    const articles = [
      { publishedAt: new Date(baseTime).toISOString(), updatedAt: new Date(baseTime + 1e7).toISOString() },
      { publishedAt: new Date(baseTime).toISOString(), updatedAt: new Date(baseTime + 1e7).toISOString() },
      { publishedAt: new Date(baseTime).toISOString() }, // not updated
    ];
    const m = computeMetrics(articles);
    expect(m.updateRatio).toBeCloseTo(2 / 3, 2);
  });

  it("ignores invalid dates", () => {
    const m = computeMetrics([
      { publishedAt: "not-a-date" },
      { publishedAt: new Date().toISOString() },
    ]);
    // Should not throw; invalid date filtered out
    expect(m.totalArticles).toBe(1);
  });
});

describe("computeSignals", () => {
  it("temporal score is bounded 0-100", () => {
    const base = { firstPublishedAt: null, lastPublishedAt: null, totalArticles: 0, yearsPublishing: 0, consistencyScore: 0, avgContentAgeDays: 0, updateRatio: 0 };

    const s0 = computeSignals({ ...base, yearsPublishing: 0 });
    expect(s0.temporal.score).toBe(0);

    const s5 = computeSignals({ ...base, yearsPublishing: 5 });
    expect(s5.temporal.score).toBe(50);

    const s15 = computeSignals({ ...base, yearsPublishing: 15 });
    expect(s15.temporal.score).toBe(100); // capped
  });

  it("scale score uses log scale", () => {
    const base = { firstPublishedAt: null, lastPublishedAt: null, totalArticles: 0, yearsPublishing: 0, consistencyScore: 0, avgContentAgeDays: 0, updateRatio: 0 };

    const s1 = computeSignals({ ...base, totalArticles: 1 });
    expect(s1.scale.score).toBeGreaterThan(0);
    expect(s1.scale.score).toBeLessThan(50);

    const s200 = computeSignals({ ...base, totalArticles: 200 });
    expect(s200.scale.score).toBe(100);
  });
});

describe("computeOverallScore", () => {
  it("is a weighted average in 0-100", () => {
    const articles = uniformArticles(100, 5);
    const m = computeMetrics(articles);
    const signals = computeSignals(m);
    const score = computeOverallScore(signals);
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(100);
  });
});

describe("generateSummary", () => {
  it("mentions years and article count", () => {
    const articles = uniformArticles(42, 3);
    const m = computeMetrics(articles);
    const signals = computeSignals(m);
    const score = computeOverallScore(signals);
    const summary = generateSummary("Acme Blog", m, score);
    expect(summary).toContain("Acme Blog");
    expect(summary).toContain("42 article");
  });

  it("handles zero articles", () => {
    const m = computeMetrics([]);
    const signals = computeSignals(m);
    const score = computeOverallScore(signals);
    const summary = generateSummary("Ghost Site", m, score);
    expect(summary).toContain("no published articles");
  });
});

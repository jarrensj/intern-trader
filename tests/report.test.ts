import { describe, expect, it } from "vitest";

import { authorKey } from "../src/lib/authors";
import { parseWatchlistText } from "../src/lib/heuristic";
import { buildDailyReport } from "../src/lib/report";
import { SAMPLE_SCANS } from "../src/lib/samples";
import type { ReportSourceInput } from "../src/lib/report";

describe("sample desk", () => {
  const sources: ReportSourceInput[] = SAMPLE_SCANS.map((sample, index) => ({
    id: `src-${index}`,
    author: sample.author,
    authorKey: authorKey(sample.author),
    inputType: "text",
    parser: "heuristic",
    parseStatus: "parsed",
    parseError: null,
    sourceUrl: null,
    createdAt: `2026-11-30T12:0${index}:00.000Z`,
    parsed: parseWatchlistText(sample.text),
  }));
  const report = buildDailyReport("2026-11-30", sources);

  it("puts the split ahead of the shared leans", () => {
    expect(report.overlaps.map((overlap) => `${overlap.symbol}:${overlap.agreement}`)).toEqual([
      "TSLA:split",
      "NVDA:agree",
      "AMD:agree",
    ]);
    expect(report.summary).toContain("NVDA and AMD are shared leans");
    expect(report.summary).toContain("TSLA is split");
    expect(report.summary).toContain("@maya, @leo, and @priya");
  });

  it("keeps each person's side on the shared names", () => {
    const tsla = report.overlaps.find((overlap) => overlap.symbol === "TSLA");
    expect(tsla?.authors.map((person) => [person.author, person.bias])).toEqual([
      ["@maya", "bearish"],
      ["@leo", "bullish"],
      ["@priya", "neutral"],
    ]);
    const nvda = report.overlaps.find((overlap) => overlap.symbol === "NVDA");
    expect(nvda?.authors.every((person) => person.bias === "bullish")).toBe(true);
  });

  it("lists names only one person mentioned", () => {
    expect(report.solos.map((solo) => solo.symbol).sort()).toEqual(["AAPL", "AVGO", "COIN", "META", "PLTR"]);
    expect(report.themes.some((theme) => theme.name === "semiconductors" && theme.symbols.includes("NVDA"))).toBe(
      true,
    );
  });
});

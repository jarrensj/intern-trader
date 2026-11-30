import { describe, expect, it } from "vitest";

import { parseWatchlistText } from "../src/lib/heuristic";
import { SAMPLE_SCANS } from "../src/lib/samples";

describe("parseWatchlistText", () => {
  it("reads a line-oriented scan", () => {
    const parsed = parseWatchlistText(SAMPLE_SCANS[0].text);
    const nvda = parsed.tickers.find((ticker) => ticker.symbol === "NVDA");
    expect(nvda).toMatchObject({
      bias: "bullish",
      companyName: "NVIDIA",
    });
    expect(nvda?.levels).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "entry", price: 142 }),
        expect.objectContaining({ kind: "stop", price: 136 }),
        expect.objectContaining({ kind: "target", price: 160 }),
      ]),
    );
    expect(nvda?.catalysts).toContain("earnings");
    expect(nvda?.thesis).toMatch(/earnings/i);
    expect(nvda?.themes).toContain("semiconductors");

    const tsla = parsed.tickers.find((ticker) => ticker.symbol === "TSLA");
    expect(tsla?.bias).toBe("bearish");
    expect(tsla?.thesis).toBe("Delivery numbers look soft");
    expect(tsla?.levels).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "entry", price: 250, note: "below" }),
        expect.objectContaining({ kind: "stop", price: 262 }),
      ]),
    );
  });

  it("keeps a shared lead-in bias and a later opposite side", () => {
    const parsed = parseWatchlistText("long NVDA and AMD. Avoid TSLA under 250.");
    expect(parsed.tickers.map((ticker) => [ticker.symbol, ticker.bias])).toEqual([
      ["NVDA", "bullish"],
      ["AMD", "bullish"],
      ["TSLA", "bearish"],
    ]);
  });

  it("does not treat ordinary capital words as tickers", () => {
    const parsed = parseWatchlistText("THE PLAN IS A LONG WEEK. USD AND AI ONLY.");
    expect(parsed.tickers).toEqual([]);
  });

  it("does not eat a ticker out of a longer word", () => {
    const parsed = parseWatchlistText("COIN bullish above 210, target 250. Bitcoin holding the range.");
    expect(parsed.tickers[0]?.thesis).toMatch(/Bitcoin/);
  });
});

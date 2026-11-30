import { describe, expect, it } from "vitest";

import { coerceSourceParse, extractJson } from "../src/lib/schema";

describe("model JSON", () => {
  it("pulls an object out of a fenced response and coerces aliases", () => {
    const parsed = coerceSourceParse(
      extractJson('```json\n{"summary":"semis","tickers":[{"symbol":"$nvda","bias":"long","levels":[{"kind":"stop","price":"135"}],"catalysts":["earnings"]}]}\n```'),
    );
    expect(parsed.tickers[0]).toMatchObject({
      symbol: "NVDA",
      companyName: "NVIDIA",
      bias: "bullish",
      themes: expect.arrayContaining(["semiconductors"]),
    });
    expect(parsed.tickers[0].levels[0]).toEqual({ kind: "stop", price: 135, note: null });
    expect(parsed.summary).toBe("semis");
  });

  it("rejects a response with no object", () => {
    expect(() => extractJson("no tickers here")).toThrow(/JSON/);
  });
});

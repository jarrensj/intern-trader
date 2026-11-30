import { describe, expect, it } from "vitest";

import { classifyAuthors } from "../src/lib/overlap";
import type { AuthorView } from "../src/lib/types";

function author(partial: Partial<AuthorView> & Pick<AuthorView, "author" | "bias">): AuthorView {
  return {
    authorKey: partial.author.toLowerCase(),
    conflicted: false,
    thesis: null,
    levels: [],
    catalysts: [],
    themes: [],
    notes: null,
    sourceIds: ["1"],
    ...partial,
  };
}

describe("classifyAuthors", () => {
  it("calls a close bullish pair an agreement", () => {
    const result = classifyAuthors([
      author({
        author: "@maya",
        bias: "bullish",
        levels: [
          { kind: "stop", price: 136, note: null },
          { kind: "target", price: 160, note: null },
        ],
      }),
      author({
        author: "@leo",
        bias: "bullish",
        levels: [
          { kind: "stop", price: 138, note: null },
          { kind: "target", price: 164, note: null },
        ],
      }),
    ]);
    expect(result.agreement).toBe("agree");
    expect(result.why).toContain("bullish");
    expect(result.why).toContain("Stops are close");
  });

  it("splits when one person is long and another is short", () => {
    const result = classifyAuthors([
      author({ author: "@maya", bias: "bearish" }),
      author({ author: "@leo", bias: "bullish" }),
    ]);
    expect(result.agreement).toBe("split");
    expect(result.why).toMatch(/Opposing sides/);
  });

  it("flags the same side when the prices are far apart", () => {
    const result = classifyAuthors([
      author({
        author: "@maya",
        bias: "bullish",
        levels: [{ kind: "target", price: 100, note: null }],
      }),
      author({
        author: "@leo",
        bias: "bullish",
        levels: [{ kind: "target", price: 180, note: null }],
      }),
    ]);
    expect(result.agreement).toBe("levels");
    expect(result.why).toContain("Targets differ");
  });

  it("stays thin when both people only listed the name", () => {
    const result = classifyAuthors([
      author({ author: "@maya", bias: null }),
      author({ author: "@leo", bias: "neutral" }),
    ]);
    expect(result.agreement).toBe("thin");
  });
});

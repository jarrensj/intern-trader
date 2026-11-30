import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = fs.mkdtempSync(path.join(os.tmpdir(), "intern-cli-"));
const tsx = path.join(process.cwd(), "node_modules", ".bin", "tsx");

function run(args: string[]): string {
  return execFileSync(tsx, ["cli/digest.ts", ...args], {
    cwd: process.cwd(),
    encoding: "utf8",
    env: {
      ...process.env,
      INTERN_TRADER_DB: path.join(root, "desk.db"),
      INTERN_TRADER_UPLOADS: path.join(root, "uploads"),
      LLM_API_KEY: "",
    },
  });
}

describe("digest CLI", () => {
  it("adds scans and prints the overlap as JSON", () => {
    run([
      "add",
      "--author",
      "@maya",
      "--date",
      "2026-11-30",
      "--text",
      "NVDA long entry 142 stop 136 target 160\nTSLA short below 250",
    ]);
    const stdout = run([
      "add",
      "--author",
      "@leo",
      "--date",
      "2026-11-30",
      "--text",
      "NVDA long entry 144 stop 138 target 164\nTSLA bullish above 255",
      "--json",
    ]);
    const body = JSON.parse(stdout) as {
      sourceId: string;
      report: { overlaps: Array<{ symbol: string; agreement: string }> };
    };
    expect(body.sourceId).toBeTruthy();
    expect(body.report.overlaps).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ symbol: "TSLA", agreement: "split" }),
        expect.objectContaining({ symbol: "NVDA", agreement: "agree" }),
      ]),
    );

    const shown = JSON.parse(run(["show", "2026-11-30", "--json"])) as { sources: unknown[] };
    expect(shown.sources).toHaveLength(2);
  });
});

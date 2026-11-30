import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({
  io: async () => {},
}));

const root = fs.mkdtempSync(path.join(os.tmpdir(), "intern-api-"));
process.env.INTERN_TRADER_DB = path.join(root, "desk.db");
process.env.INTERN_TRADER_UPLOADS = path.join(root, "uploads");
delete process.env.LLM_API_KEY;

import { POST as addScan } from "../src/app/api/days/[date]/sources/route";
import { GET as getDay } from "../src/app/api/days/[date]/route";
import { POST as loadSampleRoute } from "../src/app/api/sample/route";
import { closeDb } from "../src/lib/db";

function jsonRequest(url: string, body: unknown, method = "POST"): Request {
  return new Request(url, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("HTTP API", () => {
  beforeEach(() => {
    closeDb();
    fs.rmSync(root, { recursive: true, force: true });
    fs.mkdirSync(root, { recursive: true });
  });

  afterEach(() => {
    closeDb();
  });

  it("returns the combined desk after two posts", async () => {
    const first = await addScan(jsonRequest("http://local/api/days/2026-11-30/sources", { author: "@maya", text: "NVDA long entry 142 stop 136 target 160" }), {
      params: Promise.resolve({ date: "2026-11-30" }),
    });
    expect(first.status).toBe(201);

    const second = await addScan(
      jsonRequest("http://local/api/days/2026-11-30/sources", {
        author: "@leo",
        text: "NVDA short below 130, stop 136",
      }),
      { params: Promise.resolve({ date: "2026-11-30" }) },
    );
    expect(second.status).toBe(201);
    const created = (await second.json()) as { report: { overlaps: Array<{ symbol: string; agreement: string }> } };
    expect(created.report.overlaps).toEqual([expect.objectContaining({ symbol: "NVDA", agreement: "split" })]);

    const view = await getDay(new Request("http://local/api/days/2026-11-30"), {
      params: Promise.resolve({ date: "2026-11-30" }),
    });
    expect(view.status).toBe(200);
    const body = (await view.json()) as { sources: unknown[]; report: { overlaps: unknown[] } };
    expect(body.sources).toHaveLength(2);
    expect(body.report.overlaps).toHaveLength(1);
  });

  it("rejects a missing author", async () => {
    const response = await addScan(jsonRequest("http://local/api/days/2026-11-30/sources", { text: "NVDA long" }), {
      params: Promise.resolve({ date: "2026-11-30" }),
    });
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: string };
    expect(body.error).toMatch(/name or handle/);
  });

  it("loads the sample desk", async () => {
    const response = await loadSampleRoute(jsonRequest("http://local/api/sample", { date: "2026-11-30" }));
    expect(response.status).toBe(201);
    const body = (await response.json()) as {
      report: { overlaps: Array<{ symbol: string; agreement: string }> };
    };
    expect(body.report.overlaps.map((overlap) => overlap.agreement)).toEqual(["split", "agree", "agree"]);
  });
});

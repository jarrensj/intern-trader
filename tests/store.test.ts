import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const root = fs.mkdtempSync(path.join(os.tmpdir(), "intern-store-"));
process.env.INTERN_TRADER_DB = path.join(root, "desk.db");
process.env.INTERN_TRADER_UPLOADS = path.join(root, "uploads");
delete process.env.LLM_API_KEY;

import { closeDb } from "../src/lib/db";
import { addSource, getDayView, removeSource } from "../src/lib/ingest";
import { SAMPLE_SCANS } from "../src/lib/samples";

describe("desk store", () => {
  beforeEach(() => {
    closeDb();
    fs.rmSync(root, { recursive: true, force: true });
    fs.mkdirSync(root, { recursive: true });
  });

  afterEach(() => {
    closeDb();
  });

  it("stores two scans and reports the split", async () => {
    await addSource({ date: "2026-11-30", author: SAMPLE_SCANS[0].author, text: SAMPLE_SCANS[0].text });
    const saved = await addSource({
      date: "2026-11-30",
      author: SAMPLE_SCANS[1].author,
      text: SAMPLE_SCANS[1].text,
    });
    expect(saved.report.overlaps.find((overlap) => overlap.symbol === "TSLA")?.agreement).toBe("split");
    expect(saved.report.overlaps.find((overlap) => overlap.symbol === "NVDA")?.agreement).toBe("agree");
    expect(saved.sources).toHaveLength(2);

    const removed = removeSource("2026-11-30", saved.sourceId);
    expect(removed.sources).toHaveLength(1);
    expect(getDayView("2026-11-30").report.overlaps).toHaveLength(0);
  });

  it("rejects a scan with no owner", async () => {
    await expect(addSource({ date: "2026-11-30", author: "  ", text: "NVDA long" })).rejects.toThrow(/name or handle/);
  });
});

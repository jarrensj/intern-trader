import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

import { cleanAuthor } from "./authors";
import { resolveUploadsDir } from "./db";
import { isValidDate, todayISO } from "./dates";
import { IngestError } from "./errors";
import { fetchPublicText } from "./fetch-url";
import { interpretScan } from "./parse";
import { buildDailyReport } from "./report";
import { SAMPLE_SCANS } from "./samples";
import {
  deleteDay,
  deleteSource,
  getDay,
  insertSource,
  listDayCards,
  listSources,
  toPublicSource,
} from "./store";
import type { DayCard, DayView, IngestResult, InputType } from "./types";

const IMAGE_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

export interface AddSourceInput {
  date: string;
  author: string;
  text?: string;
  url?: string;
  image?: { base64: string; mediaType: string };
}

function requireDate(date: string): string {
  if (!isValidDate(date)) throw new IngestError("Use a real date in YYYY-MM-DD form.");
  return date;
}

function decodeImage(base64: string, mediaType: string): { bytes: Buffer; mediaType: string } {
  const type = IMAGE_EXT[mediaType] ? mediaType : "";
  if (!type) throw new IngestError("Use a PNG, JPEG, WebP, or GIF screenshot.");
  const cleaned = base64.replace(/^data:[^;]+;base64,/, "").trim();
  const bytes = Buffer.from(cleaned, "base64");
  if (bytes.length === 0) throw new IngestError("That image was empty.");
  if (bytes.length > 4 * 1024 * 1024) throw new IngestError("Images need to be under 4 MB.");
  return { bytes, mediaType: type };
}

export function getDayView(date: string): DayView {
  const valid = requireDate(date);
  const day = getDay(valid);
  const sources = day ? listSources(valid) : [];
  return {
    date: valid,
    day,
    sources: sources.map(toPublicSource),
    report: buildDailyReport(valid, sources),
  };
}

export function listDesks(): DayCard[] {
  return listDayCards();
}

export async function addSource(input: AddSourceInput): Promise<IngestResult> {
  const date = requireDate(input.date);
  const author = cleanAuthor(input.author);
  const hasText = Boolean(input.text?.trim());
  const hasUrl = Boolean(input.url?.trim());
  const hasImage = Boolean(input.image?.base64);
  const modes = [hasText, hasUrl, hasImage].filter(Boolean).length;
  if (modes !== 1) {
    throw new IngestError("Send text, a URL, or an image — one of them.");
  }

  let inputType: InputType = "text";
  let rawText: string | null = null;
  let sourceUrl: string | null = null;
  let imageBytes: { bytes: Buffer; mediaType: string } | null = null;

  if (hasText) {
    const text = input.text!.trim();
    if (text.length > 50_000) throw new IngestError("Paste under 50,000 characters.");
    rawText = text;
    inputType = "text";
  } else if (hasUrl) {
    const fetched = await fetchPublicText(input.url!.trim());
    sourceUrl = fetched.finalUrl;
    if (fetched.kind === "image") {
      inputType = "image";
      imageBytes = { bytes: fetched.bytes, mediaType: fetched.mediaType };
    } else {
      inputType = "url";
      rawText = fetched.text;
    }
  } else if (input.image) {
    inputType = "image";
    imageBytes = decodeImage(input.image.base64, input.image.mediaType);
  }

  const interpreted = await interpretScan({
    text: rawText ?? undefined,
    image: imageBytes
      ? { base64: imageBytes.bytes.toString("base64"), mediaType: imageBytes.mediaType }
      : undefined,
  });

  if (interpreted.transcript && !rawText) rawText = interpreted.transcript.slice(0, 50_000);
  let warning = interpreted.warning;
  if (inputType === "url" && interpreted.parse.tickers.length === 0) {
    warning =
      warning ??
      "No tickers were found in the page text. If this is a live chart site, paste the list or a screenshot instead.";
  }

  const id = randomUUID();
  let imagePath: string | null = null;
  if (imageBytes) {
    const dir = resolveUploadsDir();
    fs.mkdirSync(dir, { recursive: true });
    imagePath = path.join(/* turbopackIgnore: true */ dir, `${id}.${IMAGE_EXT[imageBytes.mediaType]}`);
    fs.writeFileSync(imagePath, imageBytes.bytes);
  }

  try {
    insertSource({
      id,
      dayDate: date,
      author,
      inputType,
      rawText,
      sourceUrl,
      imagePath,
      parseStatus: "parsed",
      parseError: null,
      parseWarning: warning,
      parsed: interpreted.parse,
      parser: interpreted.parser,
      createdAt: new Date().toISOString(),
    });
  } catch (error) {
    if (imagePath) fs.rmSync(imagePath, { force: true });
    throw error;
  }

  return { ...getDayView(date), sourceId: id };
}

export function removeSource(date: string, id: string): DayView {
  const valid = requireDate(date);
  const removed = deleteSource(valid, id);
  if (!removed) throw new IngestError("That scan is not on this day.", 404);
  return getDayView(valid);
}

export function removeDay(date: string): boolean {
  const valid = requireDate(date);
  return deleteDay(valid);
}

export async function loadSample(date = todayISO()): Promise<DayView> {
  const valid = requireDate(date);
  if (listSources(valid).length > 0) {
    throw new IngestError("This day already has scans. Open an empty day to load the sample.", 409);
  }
  for (const sample of SAMPLE_SCANS) {
    await addSource({ date: valid, author: sample.author, text: sample.text });
  }
  return getDayView(valid);
}

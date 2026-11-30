import fs from "node:fs";
import path from "node:path";

import { authorKey } from "./authors";
import { getDb, resolveUploadsDir } from "./db";
import { coerceSourceParse } from "./schema";
import type {
  DayCard,
  DayRecord,
  InputType,
  ParserName,
  PublicSource,
  SourceParse,
} from "./types";
import { buildDailyReport, type ReportSourceInput } from "./report";

interface DayRow {
  date: string;
  created_at: string;
  updated_at: string;
}

interface SourceRow {
  id: string;
  day_date: string;
  author: string;
  author_key: string;
  input_type: InputType;
  raw_text: string | null;
  source_url: string | null;
  image_path: string | null;
  parse_status: "parsed" | "error";
  parse_error: string | null;
  parse_warning: string | null;
  parsed_json: string | null;
  parser: ParserName;
  created_at: string;
}

export interface StoredSource extends ReportSourceInput {
  rawText: string | null;
  imagePath: string | null;
  parseWarning: string | null;
}

export interface NewSource {
  id: string;
  dayDate: string;
  author: string;
  inputType: InputType;
  rawText: string | null;
  sourceUrl: string | null;
  imagePath: string | null;
  parseStatus: "parsed" | "error";
  parseError: string | null;
  parseWarning: string | null;
  parsed: SourceParse | null;
  parser: ParserName;
  createdAt: string;
}

function mapDay(row: DayRow): DayRecord {
  return { date: row.date, createdAt: row.created_at, updatedAt: row.updated_at };
}

function readParse(row: SourceRow): { parsed: SourceParse | null; parseStatus: "parsed" | "error"; parseError: string | null } {
  if (!row.parsed_json) {
    return { parsed: null, parseStatus: row.parse_status, parseError: row.parse_error };
  }
  try {
    return {
      parsed: coerceSourceParse(JSON.parse(row.parsed_json) as unknown),
      parseStatus: row.parse_status,
      parseError: row.parse_error,
    };
  } catch {
    return {
      parsed: null,
      parseStatus: "error",
      parseError: row.parse_error ?? "Stored parse could not be read.",
    };
  }
}

function mapSource(row: SourceRow): StoredSource {
  const parsed = readParse(row);
  return {
    id: row.id,
    author: row.author,
    authorKey: row.author_key,
    inputType: row.input_type,
    parser: row.parser,
    parseStatus: parsed.parseStatus,
    parseError: parsed.parseError,
    sourceUrl: row.source_url,
    createdAt: row.created_at,
    parsed: parsed.parsed,
    rawText: row.raw_text,
    imagePath: row.image_path,
    parseWarning: row.parse_warning,
  };
}

export function toPublicSource(source: StoredSource): PublicSource {
  return {
    id: source.id,
    author: source.author,
    authorKey: source.authorKey,
    inputType: source.inputType,
    rawText: source.rawText,
    sourceUrl: source.sourceUrl,
    imageUrl: source.imagePath ? `/api/uploads/${source.id}` : null,
    parseStatus: source.parseStatus,
    parseError: source.parseError,
    parseWarning: source.parseWarning,
    parser: source.parser,
    parsed: source.parsed,
    createdAt: source.createdAt,
  };
}

export function getDay(date: string): DayRecord | null {
  const row = getDb().prepare("SELECT date, created_at, updated_at FROM days WHERE date = ?").get(date) as
    | DayRow
    | undefined;
  return row ? mapDay(row) : null;
}

export function listSources(date: string): StoredSource[] {
  const rows = getDb()
    .prepare(
      `SELECT id, day_date, author, author_key, input_type, raw_text, source_url, image_path,
              parse_status, parse_error, parse_warning, parsed_json, parser, created_at
       FROM sources WHERE day_date = ? ORDER BY created_at ASC, id ASC`,
    )
    .all(date) as unknown as SourceRow[];
  return rows.map(mapSource);
}

export function getSource(id: string): StoredSource | null {
  const row = getDb()
    .prepare(
      `SELECT id, day_date, author, author_key, input_type, raw_text, source_url, image_path,
              parse_status, parse_error, parse_warning, parsed_json, parser, created_at
       FROM sources WHERE id = ?`,
    )
    .get(id) as SourceRow | undefined;
  return row ? mapSource(row) : null;
}

export function insertSource(source: NewSource): void {
  const db = getDb();
  db.exec("BEGIN");
  try {
    db.prepare(
      `INSERT INTO days (date, created_at, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(date) DO UPDATE SET updated_at = excluded.updated_at`,
    ).run(source.dayDate, source.createdAt, source.createdAt);
    db.prepare(
      `INSERT INTO sources (
         id, day_date, author, author_key, input_type, raw_text, source_url, image_path,
         parse_status, parse_error, parse_warning, parsed_json, parser, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      source.id,
      source.dayDate,
      source.author,
      authorKey(source.author),
      source.inputType,
      source.rawText,
      source.sourceUrl,
      source.imagePath,
      source.parseStatus,
      source.parseError,
      source.parseWarning,
      source.parsed ? JSON.stringify(source.parsed) : null,
      source.parser,
      source.createdAt,
    );
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

function removeImage(imagePath: string | null): void {
  if (!imagePath) return;
  const uploads = path.resolve(resolveUploadsDir());
  const resolved = path.resolve(imagePath);
  if (!resolved.startsWith(`${uploads}${path.sep}`)) return;
  fs.rmSync(resolved, { force: true });
}

export function deleteSource(date: string, id: string): StoredSource | null {
  const source = getSource(id);
  if (!source || getSourceDay(id) !== date) return null;
  const db = getDb();
  db.prepare("DELETE FROM sources WHERE id = ? AND day_date = ?").run(id, date);
  db.prepare("UPDATE days SET updated_at = ? WHERE date = ?").run(new Date().toISOString(), date);
  removeImage(source.imagePath);
  return source;
}

function getSourceDay(id: string): string | null {
  const row = getDb().prepare("SELECT day_date FROM sources WHERE id = ?").get(id) as
    | { day_date: string }
    | undefined;
  return row?.day_date ?? null;
}

export function deleteDay(date: string): boolean {
  const sources = listSources(date);
  const result = getDb().prepare("DELETE FROM days WHERE date = ?").run(date);
  for (const source of sources) removeImage(source.imagePath);
  return Number(result.changes) > 0;
}

export function listDayCards(): DayCard[] {
  const days = getDb()
    .prepare("SELECT date, created_at, updated_at FROM days ORDER BY date DESC")
    .all() as unknown as DayRow[];
  return days.map((day) => {
    const sources = listSources(day.date);
    const report = buildDailyReport(day.date, sources);
    const authors: string[] = [];
    const seen = new Set<string>();
    for (const source of sources) {
      if (seen.has(source.authorKey)) continue;
      seen.add(source.authorKey);
      authors.push(source.author);
    }
    return {
      date: day.date,
      updatedAt: day.updated_at,
      sourceCount: sources.length,
      authorCount: report.authorCount,
      authors,
      overlapCount: report.overlaps.length,
      splitCount: report.overlaps.filter((overlap) => overlap.agreement === "split").length,
    };
  });
}

export function readUpload(id: string): { bytes: Buffer; mediaType: string } | null {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const source = getSource(id);
  if (!source?.imagePath) return null;
  const uploads = path.resolve(resolveUploadsDir());
  const resolved = path.resolve(source.imagePath);
  if (!resolved.startsWith(`${uploads}${path.sep}`)) return null;
  if (!fs.existsSync(resolved)) return null;
  const media: Record<string, string> = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
  };
  const mediaType = media[path.extname(resolved).toLowerCase()];
  if (!mediaType) return null;
  return { bytes: fs.readFileSync(resolved), mediaType };
}

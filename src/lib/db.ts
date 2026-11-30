import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS days (
  date TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sources (
  id TEXT PRIMARY KEY,
  day_date TEXT NOT NULL,
  author TEXT NOT NULL,
  author_key TEXT NOT NULL,
  input_type TEXT NOT NULL,
  raw_text TEXT,
  source_url TEXT,
  image_path TEXT,
  parse_status TEXT NOT NULL,
  parse_error TEXT,
  parse_warning TEXT,
  parsed_json TEXT,
  parser TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (day_date) REFERENCES days(date) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sources_day ON sources(day_date);
`;

let current: { path: string; db: DatabaseSync } | null = null;

export function resolveDbPath(): string {
  return process.env.INTERN_TRADER_DB?.trim() || path.join(process.cwd(), "data", "intern-trader.db");
}

export function resolveUploadsDir(): string {
  if (process.env.INTERN_TRADER_UPLOADS?.trim()) return process.env.INTERN_TRADER_UPLOADS.trim();
  const dbPath = resolveDbPath();
  if (dbPath === ":memory:") return path.join(process.cwd(), "data", "uploads");
  return path.join(path.dirname(dbPath), "uploads");
}

export function getDb(): DatabaseSync {
  const dbPath = resolveDbPath();
  if (current?.path === dbPath) return current.db;
  current?.db.close();
  if (dbPath !== ":memory:") fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA foreign_keys = ON");
  if (dbPath !== ":memory:") db.exec("PRAGMA journal_mode = WAL");
  db.exec(SCHEMA);
  current = { path: dbPath, db };
  return db;
}

export function closeDb(): void {
  current?.db.close();
  current = null;
}

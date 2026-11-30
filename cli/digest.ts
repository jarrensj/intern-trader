import fs from "node:fs";
import path from "node:path";

import { todayISO } from "../src/lib/dates";
import { resolveDbPath } from "../src/lib/db";
import { IngestError } from "../src/lib/errors";
import { addSource, getDayView, listDesks, loadSample, removeDay, removeSource } from "../src/lib/ingest";
import { llmInfo } from "../src/lib/llm";
import { renderDayList, renderReportText } from "../src/lib/present";
import type { DayView, IngestResult } from "../src/lib/types";

const USAGE = `Intern scan desk

  npm run digest -- add --author <name> --date <YYYY-MM-DD> (--text <text> | --text-file <path> | --url <url> | --image <path>) [--json]
  npm run digest -- show <YYYY-MM-DD> [--json]
  npm run digest -- list [--json]
  npm run digest -- sample [--date <YYYY-MM-DD>] [--json]
  npm run digest -- delete-source --date <YYYY-MM-DD> <sourceId> [--json]
  npm run digest -- delete-day <YYYY-MM-DD> [--json]
  npm run digest -- doctor [--json]

--server http://localhost:3000 uses the running app instead of the local database.
--text-file - reads the scan from stdin.
Images need LLM_API_KEY. Text works offline.
`;

type Flags = Map<string, string | boolean>;

function parseArgs(argv: string[]): { command?: string; positionals: string[]; flags: Flags } {
  const flags: Flags = new Map();
  const positionals: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--") continue;
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const next = argv[index + 1];
      if (next == null || next.startsWith("--")) flags.set(key, true);
      else {
        flags.set(key, next);
        index += 1;
      }
      continue;
    }
    positionals.push(arg);
  }
  return { command: positionals[0], positionals: positionals.slice(1), flags };
}

function flag(flags: Flags, key: string): string | undefined {
  const value = flags.get(key);
  if (typeof value !== "string") return undefined;
  return value;
}

function fail(message: string, json: boolean): never {
  if (json) process.stdout.write(`${JSON.stringify({ error: message })}\n`);
  else process.stderr.write(`error: ${message}\n`);
  process.exit(1);
}

function printJson(value: unknown): void {
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
}

async function request(server: string, pathname: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(new URL(pathname, server), {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const body = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) {
    throw new IngestError(body.error || `Request failed (${response.status}).`, response.status);
  }
  return body;
}

function imagePayload(filePath: string): { base64: string; mediaType: string } {
  const types: Record<string, string> = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
  };
  const mediaType = types[path.extname(filePath).toLowerCase()];
  if (!mediaType) throw new IngestError("Use a PNG, JPEG, WebP, or GIF screenshot.");
  return { base64: fs.readFileSync(filePath).toString("base64"), mediaType };
}

function readText(flags: Flags): string | undefined {
  const inline = flag(flags, "text");
  if (inline != null) return inline;
  const file = flags.get("text-file");
  if (typeof file !== "string") {
    if (file == null) return undefined;
    throw new IngestError("--text-file needs a path, or - for stdin.");
  }
  if (file === "-") return fs.readFileSync(0, "utf8");
  return fs.readFileSync(path.resolve(file), "utf8");
}

async function main(): Promise<void> {
  const { command, positionals, flags } = parseArgs(process.argv.slice(2));
  const json = flags.get("json") === true;
  const server = flag(flags, "server");
  if (!command || command === "help" || flags.get("help") === true) {
    process.stdout.write(USAGE);
    return;
  }

  try {
    if (command === "doctor") {
      if (server) {
        const health = await request(server, "/api/health");
        if (json) printJson(health);
        else process.stdout.write(`${JSON.stringify(health, null, 2)}\n`);
        return;
      }
      const info = llmInfo();
      const health = {
        ok: true,
        db: resolveDbPath(),
        llm: info.configured,
        model: info.model,
        baseUrl: info.baseUrl,
        parser: info.configured ? "llm" : "heuristic",
      };
      printJson(health);
      return;
    }

    if (command === "list") {
      if (server) {
        const body = (await request(server, "/api/days")) as { days: Parameters<typeof renderDayList>[0] };
        if (json) printJson(body);
        else process.stdout.write(renderDayList(body.days));
        return;
      }
      const days = listDesks();
      if (json) printJson({ days });
      else process.stdout.write(renderDayList(days));
      return;
    }

    if (command === "show") {
      const date = positionals[0] || flag(flags, "date");
      if (!date) fail("show needs a date.", json);
      if (server) {
        const view = (await request(server, `/api/days/${date}`)) as DayView;
        if (json) printJson(view);
        else process.stdout.write(renderReportText(view));
        return;
      }
      const view = getDayView(date);
      if (json) printJson(view);
      else process.stdout.write(renderReportText(view));
      return;
    }

    if (command === "sample") {
      const date = flag(flags, "date") || todayISO();
      if (server) {
        const view = (await request(server, "/api/sample", {
          method: "POST",
          body: JSON.stringify({ date }),
        })) as DayView;
        if (json) printJson(view);
        else process.stdout.write(renderReportText(view));
        return;
      }
      const view = await loadSample(date);
      if (json) printJson(view);
      else process.stdout.write(renderReportText(view));
      return;
    }

    if (command === "delete-day") {
      const date = positionals[0] || flag(flags, "date");
      if (!date) fail("delete-day needs a date.", json);
      if (server) {
        const body = await request(server, `/api/days/${date}`, { method: "DELETE" });
        if (json) printJson(body);
        else process.stdout.write(`Removed ${date}.\n`);
        return;
      }
      const removed = removeDay(date);
      if (!removed) fail("No desk on that day.", json);
      if (json) printJson({ ok: true, date });
      else process.stdout.write(`Removed ${date}.\n`);
      return;
    }

    if (command === "delete-source") {
      const date = flag(flags, "date");
      const id = positionals[0];
      if (!date || !id) fail("delete-source needs --date and a source id.", json);
      if (server) {
        const view = (await request(server, `/api/days/${date}/sources/${id}`, { method: "DELETE" })) as DayView;
        if (json) printJson(view);
        else process.stdout.write(renderReportText(view));
        return;
      }
      const view = removeSource(date, id);
      if (json) printJson(view);
      else process.stdout.write(renderReportText(view));
      return;
    }

    if (command === "add") {
      const date = flag(flags, "date");
      const author = flag(flags, "author");
      if (!date || !author) fail("add needs --author and --date.", json);
      const text = readText(flags);
      const url = flag(flags, "url");
      const imagePath = flag(flags, "image");
      const image = imagePath ? imagePayload(imagePath) : undefined;
      if (server) {
        const view = (await request(server, `/api/days/${date}/sources`, {
          method: "POST",
          body: JSON.stringify({
            author,
            text,
            url,
            imageBase64: image?.base64,
            imageMediaType: image?.mediaType,
          }),
        })) as IngestResult;
        if (json) printJson(view);
        else process.stdout.write(renderReportText(view));
        return;
      }
      const view = await addSource({ date, author, text, url, image });
      if (json) printJson(view);
      else process.stdout.write(renderReportText(view));
      return;
    }

    fail(`Unknown command "${command}".\n\n${USAGE}`, json);
  } catch (error) {
    if (error instanceof IngestError) fail(error.message, json);
    fail(error instanceof Error ? error.message : "Something went wrong.", json);
  }
}

void main();

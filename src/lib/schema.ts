import { unique } from "./format";
import { TICKER_INFO, normalizeSymbol } from "./tickers";
import type {
  Bias,
  Level,
  LevelKind,
  ParsedTicker,
  SourceParse,
  ThemeGroup,
} from "./types";
import { mergeTickerList } from "./merge";

const BIASES = new Set<Bias>(["bullish", "bearish", "neutral"]);
const KINDS = new Set<LevelKind>([
  "entry",
  "stop",
  "target",
  "support",
  "resistance",
  "invalidation",
  "other",
]);

const BIAS_ALIASES: Record<string, Bias> = {
  bullish: "bullish",
  bull: "bullish",
  long: "bullish",
  buy: "bullish",
  buying: "bullish",
  bearish: "bearish",
  bear: "bearish",
  short: "bearish",
  sell: "bearish",
  selling: "bearish",
  avoid: "bearish",
  neutral: "neutral",
  watch: "neutral",
  watching: "neutral",
  flat: "neutral",
};

export function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fenced ? fenced[1] : trimmed;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start < 0 || end <= start) {
    throw new Error("Model did not return JSON.");
  }
  return JSON.parse(body.slice(start, end + 1)) as unknown;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function asBias(value: unknown): Bias | null {
  if (typeof value !== "string") return null;
  return BIAS_ALIASES[value.trim().toLowerCase()] ?? null;
}

function asPrice(value: unknown): number | null {
  const numeric = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(numeric) || numeric <= 0 || numeric > 1_000_000) return null;
  return Math.round(numeric * 100) / 100;
}

function asKind(value: unknown): LevelKind {
  if (typeof value === "string" && KINDS.has(value.trim().toLowerCase() as LevelKind)) {
    return value.trim().toLowerCase() as LevelKind;
  }
  return "other";
}

function asLevel(value: unknown): Level | null {
  const record = asRecord(value);
  if (!record) return null;
  const note = asString(record.note);
  const price = asPrice(record.price);
  if (price == null && !note) return null;
  return { kind: asKind(record.kind), price, note };
}

function asStringList(value: unknown, limit: number): string[] {
  if (!Array.isArray(value)) return [];
  return unique(
    value
      .map((item) => (typeof item === "string" ? item.trim().slice(0, 80) : ""))
      .filter(Boolean),
  ).slice(0, limit);
}

export function coerceSourceParse(input: unknown): SourceParse {
  const record = asRecord(input);
  if (!record) throw new Error("Model JSON was not an object.");
  const tickerValues = Array.isArray(record.tickers) ? record.tickers : [];
  const tickers: ParsedTicker[] = [];
  for (const value of tickerValues) {
    const ticker = asRecord(value);
    if (!ticker) continue;
    const symbol = normalizeSymbol(typeof ticker.symbol === "string" ? ticker.symbol : "");
    if (!symbol) continue;
    tickers.push({
      symbol,
      companyName: asString(ticker.companyName)?.slice(0, 80) ?? null,
      bias: asBias(ticker.bias),
      thesis: asString(ticker.thesis)?.slice(0, 400) ?? null,
      levels: (Array.isArray(ticker.levels) ? ticker.levels : [])
        .map(asLevel)
        .filter((level): level is Level => level != null)
        .slice(0, 8),
      catalysts: asStringList(ticker.catalysts, 6),
      themes: asStringList(ticker.themes, 4).map((theme) => theme.toLowerCase()),
      notes: asString(ticker.notes)?.slice(0, 400) ?? null,
      directionConflict: ticker.directionConflict === true,
    });
  }

  const themes: ThemeGroup[] = [];
  if (Array.isArray(record.themes)) {
    for (const value of record.themes) {
      const theme = asRecord(value);
      if (!theme) continue;
      const name = asString(theme.name)?.toLowerCase();
      if (!name) continue;
      themes.push({
        name,
        symbols: asStringList(theme.symbols, 20).map((symbol) => normalizeSymbol(symbol)).filter(Boolean),
        note: asString(theme.note)?.slice(0, 200) ?? null,
      });
    }
  }

  return normalizeParse({
    summary: asString(record.summary)?.slice(0, 500) ?? "",
    tickers,
    themes,
  });
}

export function transcriptFrom(input: unknown): string | null {
  const record = asRecord(input);
  return record ? asString(record.transcript) : null;
}

export function themesFromTickers(tickers: ParsedTicker[]): ThemeGroup[] {
  const map = new Map<string, Set<string>>();
  for (const ticker of tickers) {
    for (const theme of ticker.themes) {
      const name = theme.trim().toLowerCase();
      if (!name) continue;
      const symbols = map.get(name) ?? new Set<string>();
      symbols.add(ticker.symbol);
      map.set(name, symbols);
    }
  }
  return [...map.entries()]
    .map(([name, symbols]) => ({
      name,
      symbols: [...symbols].sort(),
      note: null,
    }))
    .sort((a, b) => b.symbols.length - a.symbols.length || a.name.localeCompare(b.name));
}

function defaultSummary(tickers: ParsedTicker[]): string {
  if (tickers.length === 0) return "No tickers recognized.";
  const shown = tickers.slice(0, 8).map((ticker) => (ticker.bias ? `${ticker.symbol} ${ticker.bias}` : ticker.symbol));
  const extra = tickers.length > 8 ? `, +${tickers.length - 8} more` : "";
  return `${tickers.length} name${tickers.length === 1 ? "" : "s"}: ${shown.join(", ")}${extra}.`;
}

export function normalizeParse(input: SourceParse): SourceParse {
  const prepared = input.tickers
    .map((ticker) => {
      const symbol = normalizeSymbol(ticker.symbol);
      if (!symbol) return null;
      const info = TICKER_INFO[symbol];
      const themes = unique([...(info?.themes ?? []), ...ticker.themes.map((theme) => theme.toLowerCase())]);
      return {
        ...ticker,
        symbol,
        companyName: ticker.companyName?.trim() || info?.name || null,
        themes,
        thesis: ticker.thesis?.trim() || null,
        notes: ticker.notes?.trim() || null,
      };
    })
    .filter((ticker): ticker is ParsedTicker => ticker != null);

  const tickers = mergeTickerList(prepared).slice(0, 80);
  return {
    summary: input.summary.trim() || defaultSummary(tickers),
    tickers,
    themes: themesFromTickers(tickers),
  };
}

export { BIASES };

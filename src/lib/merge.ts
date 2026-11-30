import { unique } from "./format";
import type { Bias, Level, ParsedTicker } from "./types";

function directional(bias: Bias | null): bias is "bullish" | "bearish" {
  return bias === "bullish" || bias === "bearish";
}

export function mergeBias(
  current: Bias | null,
  next: Bias | null,
): { bias: Bias | null; conflicted: boolean } {
  if (current == null) return { bias: next, conflicted: false };
  if (next == null) return { bias: current, conflicted: false };
  if (current === next) return { bias: current, conflicted: false };
  if (directional(current) && directional(next)) return { bias: null, conflicted: true };
  if (directional(current) && next === "neutral") return { bias: current, conflicted: false };
  if (directional(next) && current === "neutral") return { bias: next, conflicted: false };
  return { bias: current, conflicted: false };
}

function sameLevel(a: Level, b: Level): boolean {
  return a.kind === b.kind && a.price === b.price && (a.note ?? null) === (b.note ?? null);
}

export function mergeTickerList(tickers: ParsedTicker[]): ParsedTicker[] {
  const order: string[] = [];
  const grouped = new Map<string, ParsedTicker>();

  for (const ticker of tickers) {
    const existing = grouped.get(ticker.symbol);
    if (!existing) {
      order.push(ticker.symbol);
      grouped.set(ticker.symbol, {
        ...ticker,
        levels: [...ticker.levels],
        catalysts: [...ticker.catalysts],
        themes: [...ticker.themes],
      });
      continue;
    }
    const merged = mergeBias(existing.bias, ticker.bias);
    const conflicted = existing.directionConflict || ticker.directionConflict || merged.conflicted;
    existing.bias = conflicted ? null : merged.bias;
    existing.directionConflict = conflicted;
    existing.companyName = existing.companyName ?? ticker.companyName;
    existing.thesis = joinText(existing.thesis, ticker.thesis);
    existing.notes = joinText(existing.notes, ticker.notes);
    for (const level of ticker.levels) {
      if (!existing.levels.some((item) => sameLevel(item, level))) existing.levels.push(level);
    }
    existing.levels = existing.levels.slice(0, 8);
    existing.catalysts = unique([...existing.catalysts, ...ticker.catalysts]).slice(0, 6);
    existing.themes = unique([...existing.themes, ...ticker.themes]);
  }

  return order.map((symbol) => grouped.get(symbol)!);
}

function joinText(current: string | null, next: string | null): string | null {
  const parts = unique([current ?? "", next ?? ""]);
  if (parts.length === 0) return null;
  return parts.join(" ").slice(0, 400);
}

import { escapeRegExp, unique } from "./format";
import { normalizeParse } from "./schema";
import { SAFE_TICKERS, STOPWORDS, TICKER_INFO, normalizeSymbol } from "./tickers";
import type { Bias, Level, LevelKind, ParsedTicker } from "./types";

const BIAS_PATTERN =
  "bullish|long|buy|buying|calls|breakout|bearish|short|sell|selling|puts|breakdown|avoid|fade|watch|watching|neutral";

function biasRegex(): RegExp {
  return new RegExp(`\\b(${BIAS_PATTERN})\\b`, "gi");
}

const BIAS_OF: Record<string, Bias> = {
  bullish: "bullish",
  long: "bullish",
  buy: "bullish",
  buying: "bullish",
  calls: "bullish",
  breakout: "bullish",
  bearish: "bearish",
  short: "bearish",
  sell: "bearish",
  selling: "bearish",
  puts: "bearish",
  breakdown: "bearish",
  avoid: "bearish",
  fade: "bearish",
  watch: "neutral",
  watching: "neutral",
  neutral: "neutral",
};

interface Token {
  type: "bias" | "ticker";
  index: number;
  end: number;
  bias?: Bias;
  symbol?: string;
}

function overlaps(spans: Array<[number, number]>, start: number, end: number): boolean {
  return spans.some(([spanStart, spanEnd]) => start < spanEnd && end > spanStart);
}

function isLineLead(line: string, index: number): boolean {
  return /^(?:[-*•]\s*|\d+[.)]\s*)?$/.test(line.slice(0, index));
}

function hasPrice(line: string): boolean {
  return /\$?\d{1,5}(?:\.\d{1,2})?/.test(line);
}

function acceptLead(symbol: string, line: string): boolean {
  const stripped = line.trim().replace(/^\$/, "");
  if (stripped === symbol) return true;
  return hasPrice(line) || new RegExp(`\\b(${BIAS_PATTERN})\\b`, "i").test(line);
}

function tokenize(line: string): Token[] {
  const tokens: Token[] = [];
  const spans: Array<[number, number]> = [];

  for (const match of line.matchAll(biasRegex())) {
    const word = match[1].toLowerCase();
    const start = match.index ?? 0;
    const end = start + match[0].length;
    tokens.push({ type: "bias", index: start, end, bias: BIAS_OF[word] });
    spans.push([start, end]);
  }

  for (const match of line.matchAll(/\$([A-Za-z]{1,5}(?:\.[A-Za-z])?)\b/g)) {
    const start = match.index ?? 0;
    const end = start + match[0].length;
    if (overlaps(spans, start, end)) continue;
    const symbol = normalizeSymbol(match[1]);
    if (!symbol || (STOPWORDS.has(symbol) && !TICKER_INFO[symbol])) continue;
    tokens.push({ type: "ticker", index: start, end, symbol });
    spans.push([start, end]);
  }

  for (const match of line.matchAll(/\b([A-Z]{1,5}(?:\.[A-Z])?)\b/g)) {
    const start = match.index ?? 0;
    const end = start + match[0].length;
    if (overlaps(spans, start, end)) continue;
    const symbol = match[1];
    if (STOPWORDS.has(symbol) && !TICKER_INFO[symbol]) continue;
    const safe = SAFE_TICKERS.has(symbol);
    const lead = isLineLead(line, start);
    if (!safe && !lead) continue;
    if (lead && !safe && !acceptLead(symbol, line)) continue;
    if (!safe && !lead) continue;
    tokens.push({ type: "ticker", index: start, end, symbol });
    spans.push([start, end]);
  }

  tokens.sort((a, b) => a.index - b.index || a.end - b.end);
  return tokens;
}

function assignBiases(tokens: Token[], carry: Bias | null): Map<Token, Bias | null> {
  const tickers = tokens.filter((token) => token.type === "ticker");
  const biases = tokens.filter((token) => token.type === "bias");
  const assigned = new Map<Token, Bias | null>();
  if (biases.length === 0) {
    for (const ticker of tickers) assigned.set(ticker, carry);
    return assigned;
  }

  // A bias covers the tickers after it until the next bias.
  // Tickers that show up first ("NVDA long", "AMD bullish") take the first bias.
  const first = biases[0];
  for (const ticker of tickers) {
    if (ticker.index < first.index) {
      assigned.set(ticker, first.bias ?? null);
      continue;
    }
    let owner = first;
    for (const bias of biases) {
      if (bias.index < ticker.index) owner = bias;
    }
    assigned.set(ticker, owner.bias ?? null);
  }
  return assigned;
}

function splitSentences(line: string): string[] {
  const parts: string[] = [];
  let start = 0;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char !== "." && char !== "!" && char !== "?") continue;
    const before = line[index - 1] ?? "";
    const after = line[index + 1] ?? "";
    if (/\d/.test(before) && /\d/.test(after)) continue;
    parts.push(line.slice(start, index));
    start = index + 1;
  }
  parts.push(line.slice(start));
  return parts.map((part) => part.trim()).filter(Boolean);
}

function parsePrice(raw: string): number | null {
  const value = Number(raw.replace("$", ""));
  if (!Number.isFinite(value) || value <= 0 || value > 100_000) return null;
  if (value >= 1900 && value <= 2099 && !raw.startsWith("$") && !raw.includes(".")) return null;
  return Math.round(value * 100) / 100;
}

function entryNote(keyword: string): string | null {
  const word = keyword.toLowerCase();
  if (word === "above" || word === "over") return "above";
  if (word === "below" || word === "under") return "below";
  return null;
}

function extractLevels(window: string): Level[] {
  const levels: Level[] = [];
  const used: Array<[number, number]> = [];
  const free = (start: number, end: number) => !used.some(([usedStart, usedEnd]) => start < usedEnd && end > usedStart);
  const take = (start: number, end: number, level: Level) => {
    if (!free(start, end)) return;
    used.push([start, end]);
    levels.push(level);
  };

  const labeled: Array<{ kind: LevelKind; re: RegExp; note?: (keyword: string) => string | null }> = [
    { kind: "invalidation", re: /\b(invalidation)\b[^$\d]{0,16}(\$?\d+(?:\.\d{1,2})?)/gi },
    { kind: "stop", re: /\b(stop|stops|sl)\b[^$\d]{0,16}(\$?\d+(?:\.\d{1,2})?)/gi },
    { kind: "target", re: /\b(target|targets|tgt|pt)\b[^$\d]{0,16}(\$?\d+(?:\.\d{1,2})?)/gi },
    { kind: "support", re: /\b(support)\b[^$\d]{0,16}(\$?\d+(?:\.\d{1,2})?)/gi },
    { kind: "resistance", re: /\b(resistance)\b[^$\d]{0,16}(\$?\d+(?:\.\d{1,2})?)/gi },
    {
      kind: "entry",
      re: /\b(entry|enter|above|below|over|under|through)\b[^$\d]{0,16}(\$?\d+(?:\.\d{1,2})?)/gi,
      note: entryNote,
    },
    { kind: "support", re: /(\$?\d+(?:\.\d{1,2})?)\s*(holds|hold)\b/gi },
  ];

  for (const pattern of labeled) {
    for (const match of window.matchAll(pattern.re)) {
      const number = pattern.kind === "support" && match[2] && /hold/i.test(match[2]) ? match[1] : match[2];
      const keyword = pattern.kind === "support" && match[2] && /hold/i.test(match[2]) ? match[2] : match[1];
      if (!number || match.index == null) continue;
      const price = parsePrice(number);
      if (price == null) continue;
      take(match.index, match.index + match[0].length, {
        kind: pattern.kind,
        price,
        note: pattern.note ? pattern.note(keyword) : null,
      });
    }
  }

  for (const match of window.matchAll(/\$?\d+(?:\.\d{1,2})?/g)) {
    const raw = match[0];
    const start = match.index ?? 0;
    const end = start + raw.length;
    if (!free(start, end)) continue;
    const after = window.slice(end).trimStart();
    if (after.startsWith("%")) continue;
    if (raw.endsWith(".") === false && window[end] === "." && /[A-Za-z]/.test(window[end + 1] ?? "")) continue;
    const price = parsePrice(raw);
    if (price == null) continue;
    const bare = !raw.startsWith("$") && !raw.includes(".");
    if (bare && price < 5) continue;
    take(start, end, { kind: "other", price, note: null });
  }

  return levels.slice(0, 8);
}

function catalystsFrom(window: string): string[] {
  const found: string[] = [];
  const explicit = window.match(/\bcatalysts?\b\s*[:\-–]?\s*([^.\n]+)/i);
  if (explicit?.[1] && !/^\s*(is|are|the)\b/i.test(explicit[1])) {
    found.push(explicit[1].trim().slice(0, 80));
  }
  if (/\bearnings\b/i.test(window)) found.push("earnings");
  if (/\bFDA\b/.test(window)) found.push("FDA");
  if (/\b(?:FOMC|CPI)\b/.test(window) || /\bfed\b/i.test(window)) found.push("macro");
  if (/\bcontracts?\b/i.test(window)) found.push("contracts");
  return unique(found).slice(0, 6);
}

function thesisFrom(window: string, symbol: string): string | null {
  const symbolPattern = escapeRegExp(symbol);
  let text = window.replace(new RegExp(`\\$${symbolPattern}\\b`, "gi"), " ");
  text = text.replace(new RegExp(`\\b${symbolPattern}\\b`, "gi"), " ");
  text = text.replace(/\$/g, " ");
  text = text.replace(biasRegex(), " ");
  text = text.replace(
    /\b(entries|entry|enter|stops|stop|targets|target|support|resistance|invalidation|sl|tgt|pt)\b/gi,
    " ",
  );
  text = text.replace(/\$?\d+(?:\.\d{1,2})?%?/g, " ");
  text = text.replace(/[—–|]/g, " ");
  text = text.replace(/\s+/g, " ").trim();
  for (let pass = 0; pass < 4; pass += 1) {
    const next = text
      .replace(/^[\s,;:.()]+|[\s,;:.()]+$/g, "")
      .replace(/^(?:and|the|a|an|on|if|with|into|through|still|above|below|over|under|only)\b/i, "")
      .trim();
    if (next === text) break;
    text = next;
  }
  if (text.length < 8) return null;
  return text.slice(0, 400);
}

function hitFrom(symbol: string, bias: Bias | null, window: string): ParsedTicker {
  return {
    symbol,
    companyName: null,
    bias,
    thesis: thesisFrom(window, symbol),
    levels: extractLevels(window),
    catalysts: catalystsFrom(window),
    themes: [],
    notes: null,
    directionConflict: false,
  };
}

export function parseWatchlistText(text: string): ReturnType<typeof normalizeParse> {
  const hits: ParsedTicker[] = [];
  let carry: Bias | null = null;

  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) {
      carry = null;
      continue;
    }
    let sentenceCarry: Bias | null = carry;
    let sawTicker = false;
    const sentences = splitSentences(trimmed);
    for (let sentenceIndex = 0; sentenceIndex < sentences.length; sentenceIndex += 1) {
      const sentence = sentences[sentenceIndex];
      const tokens = tokenize(sentence);
      const tickers = tokens.filter((token) => token.type === "ticker");
      if (tickers.length === 0) {
        const biases = tokens.filter((token) => token.type === "bias");
        if (biases.length && (sentence.endsWith(":") || sentence.length < 40)) {
          sentenceCarry = biases[biases.length - 1].bias ?? null;
        }
        continue;
      }
      sawTicker = true;
      const biases = assignBiases(tokens, sentenceCarry);
      const following = sentences[sentenceIndex + 1];
      const followingTokens = following ? tokenize(following) : [];
      const followingHasTicker = followingTokens.some((token) => token.type === "ticker");
      const followingHasBias = followingTokens.some((token) => token.type === "bias");
      tickers.forEach((ticker, index) => {
        const start = index === 0 ? 0 : tickers[index - 1].end;
        const end = index + 1 < tickers.length ? tickers[index + 1].index : sentence.length;
        const trailing =
          index === tickers.length - 1 && following && !followingHasTicker && !followingHasBias ? `. ${following}` : "";
        hits.push(hitFrom(ticker.symbol!, biases.get(ticker) ?? null, `${sentence.slice(start, end)}${trailing}`));
      });
      sentenceCarry = null;
    }
    carry = sawTicker ? null : sentenceCarry;
  }

  return normalizeParse({ summary: "", tickers: hits, themes: [] });
}

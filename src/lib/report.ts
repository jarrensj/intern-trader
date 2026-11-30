import { joinNames, unique } from "./format";
import { mergeBias } from "./merge";
import { classifyAuthors } from "./overlap";
import { themesFromTickers } from "./schema";
import { formatShortDate } from "./dates";
import type {
  Agreement,
  AuthorView,
  DailyReport,
  Level,
  OverlapTicker,
  ParsedTicker,
  ReportSource,
  SoloTicker,
  SourceParse,
} from "./types";

export interface ReportSourceInput {
  id: string;
  author: string;
  authorKey: string;
  inputType: ReportSource["inputType"];
  parser: ReportSource["parser"];
  parseStatus: "parsed" | "error";
  parseError: string | null;
  sourceUrl: string | null;
  createdAt: string;
  parsed: SourceParse | null;
}

const AGREEMENT_RANK: Record<Agreement, number> = {
  split: 0,
  levels: 1,
  agree: 2,
  thin: 3,
};

interface Mention {
  sourceId: string;
  author: string;
  authorKey: string;
  ticker: ParsedTicker;
}

function sameLevel(a: Level, b: Level): boolean {
  return a.kind === b.kind && a.price === b.price && a.note === b.note;
}

function foldAuthor(mentions: Mention[]): AuthorView {
  let bias = mentions[0]?.ticker.bias ?? null;
  let conflicted = false;
  const levels: Level[] = [];
  const catalysts: string[] = [];
  const themes: string[] = [];
  const theses: string[] = [];
  const notes: string[] = [];
  const sourceIds: string[] = [];

  for (const mention of mentions) {
    const merged = mergeBias(bias, mention.ticker.bias);
    conflicted = conflicted || merged.conflicted || mention.ticker.directionConflict;
    bias = merged.bias;
    sourceIds.push(mention.sourceId);
    if (mention.ticker.thesis) theses.push(mention.ticker.thesis);
    if (mention.ticker.notes) notes.push(mention.ticker.notes);
    for (const level of mention.ticker.levels) {
      if (!levels.some((item) => sameLevel(item, level))) levels.push(level);
    }
    catalysts.push(...mention.ticker.catalysts);
    themes.push(...mention.ticker.themes);
  }

  if (conflicted) bias = null;
  const first = mentions[0];
  return {
    author: first.author,
    authorKey: first.authorKey,
    bias,
    conflicted,
    thesis: unique(theses).join(" ") || null,
    levels: levels.slice(0, 8),
    catalysts: unique(catalysts).slice(0, 6),
    themes: unique(themes),
    notes: unique(notes).join(" ") || null,
    sourceIds,
  };
}

export function buildDailyReport(date: string, sources: ReportSourceInput[]): DailyReport {
  const mentions: Mention[] = [];
  for (const source of sources) {
    if (source.parseStatus !== "parsed" || !source.parsed) continue;
    for (const ticker of source.parsed.tickers) {
      mentions.push({
        sourceId: source.id,
        author: source.author,
        authorKey: source.authorKey,
        ticker,
      });
    }
  }

  const bySymbol = new Map<string, Mention[]>();
  const symbolOrder: string[] = [];
  for (const mention of mentions) {
    if (!bySymbol.has(mention.ticker.symbol)) {
      bySymbol.set(mention.ticker.symbol, []);
      symbolOrder.push(mention.ticker.symbol);
    }
    bySymbol.get(mention.ticker.symbol)!.push(mention);
  }

  const overlaps: OverlapTicker[] = [];
  const solos: SoloTicker[] = [];

  for (const symbol of symbolOrder) {
    const group = bySymbol.get(symbol)!;
    const byAuthor = new Map<string, Mention[]>();
    const authorOrder: string[] = [];
    for (const mention of group) {
      if (!byAuthor.has(mention.authorKey)) {
        byAuthor.set(mention.authorKey, []);
        authorOrder.push(mention.authorKey);
      }
      byAuthor.get(mention.authorKey)!.push(mention);
    }
    const companyName = group.find((mention) => mention.ticker.companyName)?.ticker.companyName ?? null;
    const themes = unique(group.flatMap((mention) => mention.ticker.themes));

    if (authorOrder.length >= 2) {
      const authors = authorOrder.map((key) => foldAuthor(byAuthor.get(key)!));
      const { agreement, why } = classifyAuthors(authors);
      overlaps.push({ symbol, companyName, authors, agreement, why, themes });
      continue;
    }

    const author = foldAuthor(byAuthor.get(authorOrder[0])!);
    solos.push({
      symbol,
      companyName,
      author: author.author,
      authorKey: author.authorKey,
      bias: author.bias,
      conflicted: author.conflicted,
      thesis: author.thesis,
      levels: author.levels,
      catalysts: author.catalysts,
      themes,
      notes: author.notes,
    });
  }

  overlaps.sort(
    (a, b) =>
      AGREEMENT_RANK[a.agreement] - AGREEMENT_RANK[b.agreement] ||
      b.authors.length - a.authors.length ||
      a.symbol.localeCompare(b.symbol),
  );

  const themeTickers = [
    ...overlaps.map((overlap) => ({
      symbol: overlap.symbol,
      themes: overlap.themes,
    })),
    ...solos.map((solo) => ({ symbol: solo.symbol, themes: solo.themes })),
  ];
  const themes = themesFromTickers(
    themeTickers.map((ticker) => ({
      symbol: ticker.symbol,
      companyName: null,
      bias: null,
      thesis: null,
      levels: [],
      catalysts: [],
      themes: ticker.themes,
      notes: null,
      directionConflict: false,
    })),
  ).filter((theme) => theme.symbols.length >= 2);

  const reportSources: ReportSource[] = sources.map((source) => ({
    id: source.id,
    author: source.author,
    inputType: source.inputType,
    parser: source.parser,
    parseStatus: source.parseStatus,
    parseError: source.parseError,
    summary: source.parsed?.summary ?? null,
    tickerCount: source.parsed?.tickers.length ?? 0,
    sourceUrl: source.sourceUrl,
    createdAt: source.createdAt,
  }));

  const parsed = sources.filter((source) => source.parseStatus === "parsed");
  const authors: string[] = [];
  const seen = new Set<string>();
  for (const source of parsed) {
    if (seen.has(source.authorKey)) continue;
    seen.add(source.authorKey);
    authors.push(source.author);
  }

  return {
    date,
    sourceCount: sources.length,
    authorCount: authors.length,
    tickerCount: overlaps.length + solos.length,
    summary: summarize(date, sources, authors, overlaps, solos),
    overlaps,
    solos,
    themes,
    sources: reportSources,
  };
}

function listSymbols(overlaps: OverlapTicker[]): string[] {
  return overlaps.map((overlap) => overlap.symbol);
}

function summarize(
  date: string,
  sources: ReportSourceInput[],
  authors: string[],
  overlaps: OverlapTicker[],
  solos: SoloTicker[],
): string {
  const parsedCount = sources.filter((source) => source.parseStatus === "parsed").length;
  const failed = sources.length - parsedCount;
  if (parsedCount === 0) {
    return sources.length === 0 ? "No scans on this day yet." : "The scans on this day did not parse.";
  }
  const names = overlaps.length + solos.length;
  let lead = `${formatShortDate(date)} — ${parsedCount} scan${parsedCount === 1 ? "" : "s"} from ${joinNames(authors)}. ${names} name${names === 1 ? "" : "s"}.`;
  if (failed) lead += ` ${failed} could not be read.`;
  if (overlaps.length === 0) return `${lead} No shared names yet.`;

  const parts: string[] = [];
  const agrees = listSymbols(overlaps.filter((overlap) => overlap.agreement === "agree"));
  const splits = listSymbols(overlaps.filter((overlap) => overlap.agreement === "split"));
  const levels = listSymbols(overlaps.filter((overlap) => overlap.agreement === "levels"));
  const thins = listSymbols(overlaps.filter((overlap) => overlap.agreement === "thin"));
  if (agrees.length) {
    parts.push(`${joinNames(agrees)} ${agrees.length === 1 ? "is a shared lean" : "are shared leans"}`);
  }
  if (splits.length) parts.push(`${joinNames(splits)} ${splits.length === 1 ? "is split" : "are split"}`);
  if (levels.length) {
    parts.push(
      `${joinNames(levels)} ${levels.length === 1 ? "matches on side but not on price" : "match on side but not on price"}`,
    );
  }
  if (thins.length) {
    parts.push(
      `${joinNames(thins)} ${thins.length === 1 ? "is on more than one list without a shared side" : "are on more than one list without a shared side"}`,
    );
  }
  return `${lead} ${parts.join(". ")}.`;
}

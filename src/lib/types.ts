export type Bias = "bullish" | "bearish" | "neutral";

export type LevelKind =
  | "entry"
  | "stop"
  | "target"
  | "support"
  | "resistance"
  | "invalidation"
  | "other";

export type InputType = "text" | "url" | "image";

export type ParserName = "llm" | "heuristic" | "none";

export type Agreement = "agree" | "split" | "levels" | "thin";

export interface Level {
  kind: LevelKind;
  price: number | null;
  note: string | null;
}

export interface ParsedTicker {
  symbol: string;
  companyName: string | null;
  bias: Bias | null;
  thesis: string | null;
  levels: Level[];
  catalysts: string[];
  themes: string[];
  notes: string | null;
  directionConflict: boolean;
}

export interface ThemeGroup {
  name: string;
  symbols: string[];
  note: string | null;
}

export interface SourceParse {
  summary: string;
  tickers: ParsedTicker[];
  themes: ThemeGroup[];
}

export interface AuthorView {
  author: string;
  authorKey: string;
  bias: Bias | null;
  conflicted: boolean;
  thesis: string | null;
  levels: Level[];
  catalysts: string[];
  themes: string[];
  notes: string | null;
  sourceIds: string[];
}

export interface OverlapTicker {
  symbol: string;
  companyName: string | null;
  authors: AuthorView[];
  agreement: Agreement;
  why: string;
  themes: string[];
}

export interface SoloTicker {
  symbol: string;
  companyName: string | null;
  author: string;
  authorKey: string;
  bias: Bias | null;
  conflicted: boolean;
  thesis: string | null;
  levels: Level[];
  catalysts: string[];
  themes: string[];
  notes: string | null;
}

export interface ReportSource {
  id: string;
  author: string;
  inputType: InputType;
  parser: ParserName;
  parseStatus: "parsed" | "error";
  parseError: string | null;
  summary: string | null;
  tickerCount: number;
  sourceUrl: string | null;
  createdAt: string;
}

export interface DailyReport {
  date: string;
  sourceCount: number;
  authorCount: number;
  tickerCount: number;
  summary: string;
  overlaps: OverlapTicker[];
  solos: SoloTicker[];
  themes: ThemeGroup[];
  sources: ReportSource[];
}

export interface PublicSource {
  id: string;
  author: string;
  authorKey: string;
  inputType: InputType;
  rawText: string | null;
  sourceUrl: string | null;
  imageUrl: string | null;
  parseStatus: "parsed" | "error";
  parseError: string | null;
  parseWarning: string | null;
  parser: ParserName;
  parsed: SourceParse | null;
  createdAt: string;
}

export interface DayRecord {
  date: string;
  createdAt: string;
  updatedAt: string;
}

export interface DayView {
  date: string;
  day: DayRecord | null;
  sources: PublicSource[];
  report: DailyReport;
}

export interface IngestResult extends DayView {
  sourceId: string;
}

export interface DayCard {
  date: string;
  updatedAt: string;
  sourceCount: number;
  authorCount: number;
  authors: string[];
  overlapCount: number;
  splitCount: number;
}

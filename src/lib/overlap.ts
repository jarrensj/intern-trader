import { formatPrice, joinNames } from "./format";
import type { Agreement, AuthorView, Bias, LevelKind } from "./types";

/**
 * Prices for the same role count as the same level when they sit within 5%
 * and the gap is more than fifty cents. Targets and stops are noisy in
 * pasted scans; tighter than this marks ordinary rounding as a disagreement.
 */
export const LEVEL_TOLERANCE = 0.05;
export const LEVEL_MIN_GAP = 0.5;

const COMPARE_KINDS: LevelKind[] = [
  "entry",
  "stop",
  "target",
  "support",
  "resistance",
  "invalidation",
];

const KIND_LABEL: Record<LevelKind, string> = {
  entry: "Entries",
  stop: "Stops",
  target: "Targets",
  support: "Support",
  resistance: "Resistance",
  invalidation: "Invalidations",
  other: "Prices",
};

export interface LevelRelation {
  conflict: boolean;
  sentences: string[];
}

export function describeLevels(authors: AuthorView[]): LevelRelation {
  const sentences: string[] = [];
  let conflict = false;

  for (const kind of COMPARE_KINDS) {
    const prices: number[] = [];
    for (const author of authors) {
      const level = author.levels.find((item) => item.kind === kind && item.price != null);
      if (level?.price != null) prices.push(level.price);
    }
    if (prices.length < 2) continue;
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const relative = max === 0 ? 0 : (max - min) / Math.abs(max);
    const span =
      prices.length === 2
        ? `${formatPrice(prices[0])} and ${formatPrice(prices[1])}`
        : `${formatPrice(min)}–${formatPrice(max)}`;
    if (relative > LEVEL_TOLERANCE && max - min > LEVEL_MIN_GAP) {
      conflict = true;
      sentences.push(`${KIND_LABEL[kind]} differ (${span}).`);
    } else {
      sentences.push(`${KIND_LABEL[kind]} are close (${span}).`);
    }
  }

  return { conflict, sentences };
}

function sidePhrase(author: AuthorView): string {
  if (author.conflicted) return `${author.author} has conflicting notes`;
  if (author.bias === "bullish") return `${author.author} is bullish`;
  if (author.bias === "bearish") return `${author.author} is bearish`;
  if (author.bias === "neutral") return `${author.author} is watching`;
  return `${author.author} states no side`;
}

export function classifyAuthors(authors: AuthorView[]): { agreement: Agreement; why: string } {
  const levels = describeLevels(authors);
  const directional = authors.filter(
    (author) => !author.conflicted && (author.bias === "bullish" || author.bias === "bearish"),
  );
  const sides = new Set(directional.map((author) => author.bias as Bias));
  const levelText = levels.sentences.join(" ");

  let agreement: Agreement;
  if (sides.size >= 2) agreement = "split";
  else if (levels.conflict) agreement = "levels";
  else if (directional.length >= 2 && sides.size === 1) agreement = "agree";
  else agreement = "thin";

  let why: string;
  if (agreement === "split") {
    why = `Opposing sides: ${authors.map(sidePhrase).join("; ")}.`;
  } else if (agreement === "levels") {
    const biasNote =
      directional.length >= 2
        ? `${joinNames(directional.map((author) => author.author))} share a ${directional[0].bias} bias.`
        : "";
    why = [levelText, biasNote].filter(Boolean).join(" ");
  } else if (agreement === "agree") {
    const names = joinNames(directional.map((author) => author.author));
    const quiet = authors.filter((author) => author.bias !== directional[0].bias || author.conflicted);
    const quietNote = quiet.length
      ? ` ${joinNames(quiet.map((author) => author.author))} did not state that side.`
      : "";
    why = `${names} are ${directional[0].bias}. ${levelText || "No conflicting levels."}${quietNote}`;
  } else {
    why = `Shared watch, no shared side. ${authors.map(sidePhrase).join("; ")}.`;
  }

  if ((agreement === "split" || agreement === "thin") && levelText) {
    why = `${why} ${levelText}`.replace(/\s+/g, " ").trim();
  }

  return { agreement, why: why.replace(/\s+/g, " ").trim() };
}

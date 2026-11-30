import { formatLevels } from "./format";
import { formatLongDate } from "./dates";
import type { DayCard, DayView } from "./types";

const AGREEMENT_LABEL = {
  agree: "AGREE",
  split: "SPLIT",
  levels: "LEVELS DIFFER",
  thin: "WATCH ONLY",
} as const;

function biasLabel(bias: string | null, conflicted = false): string {
  if (conflicted) return "conflicted";
  return bias ?? "no side";
}

export function renderReportText(view: DayView): string {
  const lines: string[] = [formatLongDate(view.date), view.report.summary, ""];
  if (view.report.overlaps.length === 0) {
    lines.push("No overlap yet.");
  } else {
    lines.push("OVERLAP");
    for (const overlap of view.report.overlaps) {
      lines.push(`${overlap.symbol}  ${AGREEMENT_LABEL[overlap.agreement]}`);
      lines.push(`  ${overlap.why}`);
      for (const author of overlap.authors) {
        const levels = formatLevels(author.levels);
        lines.push(
          `  ${author.author}  ${biasLabel(author.bias, author.conflicted)}${levels ? `  ${levels}` : ""}`,
        );
        if (author.thesis) lines.push(`    ${author.thesis}`);
      }
      lines.push("");
    }
  }

  if (view.report.solos.length) {
    lines.push("ONE PERSON");
    for (const solo of view.report.solos) {
      const levels = formatLevels(solo.levels);
      lines.push(
        `${solo.symbol}  ${solo.author}  ${biasLabel(solo.bias, solo.conflicted)}${levels ? `  ${levels}` : ""}`,
      );
    }
    lines.push("");
  }
  return lines.join("\n").trimEnd() + "\n";
}

export function renderDayList(cards: DayCard[]): string {
  if (cards.length === 0) return "No desks yet.\n";
  return (
    cards
      .map((card) => {
        const who = card.authors.length ? card.authors.join(", ") : "empty";
        return `${card.date}  ${card.sourceCount} scans  ${who}  ${card.overlapCount} shared  ${card.splitCount} split`;
      })
      .join("\n") + "\n"
  );
}

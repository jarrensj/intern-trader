import type { Level } from "./types";

export function unique(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const trimmed = value.trim();
    if (!trimmed) continue;
    const id = trimmed.toLowerCase();
    if (seen.has(id)) continue;
    seen.add(id);
    result.push(trimmed);
  }
  return result;
}

export function joinNames(names: string[]): string {
  if (names.length === 0) return "nobody";
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}

export function formatPrice(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  if (Number.isInteger(rounded)) return rounded.toFixed(0);
  return rounded.toFixed(2).replace(/0$/, "");
}

const LEVEL_ORDER = [
  "entry",
  "stop",
  "target",
  "support",
  "resistance",
  "invalidation",
  "other",
] as const;

export function formatLevel(level: Level): string {
  const price = level.price == null ? null : formatPrice(level.price);
  if (level.kind === "other") {
    if (price && level.note) return `${price} (${level.note})`;
    return price ?? level.note ?? "";
  }
  const body = price ? `${level.kind} ${price}` : level.kind;
  return level.note ? `${body} (${level.note})` : body;
}

export function formatLevels(levels: Level[]): string {
  return [...levels]
    .sort(
      (a, b) =>
        LEVEL_ORDER.indexOf(a.kind) - LEVEL_ORDER.indexOf(b.kind) ||
        (a.price ?? 0) - (b.price ?? 0),
    )
    .map(formatLevel)
    .filter(Boolean)
    .join(" · ");
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function shortError(error: unknown): string {
  const message = error instanceof Error ? error.message : "unknown error";
  return message.replace(/\s+/g, " ").slice(0, 180);
}

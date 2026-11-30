import { IngestError } from "./errors";

const COLORS = ["#1e3a6e", "#1c6b45", "#8a4b08", "#6d28d9", "#0f6f8c", "#9d2a2a"];

export function cleanAuthor(input: string): string {
  const author = input.trim().replace(/\s+/g, " ");
  if (!author) {
    throw new IngestError("Add a name or handle for whose scan this is.");
  }
  if (author.length > 40) {
    throw new IngestError("Keep the name under 40 characters.");
  }
  if (/[\u0000-\u001f]/.test(author)) {
    throw new IngestError("That name has characters that will not display.");
  }
  return author;
}

export function authorKey(author: string): string {
  return author.trim().replace(/^@+/, "").replace(/\s+/g, " ").toLowerCase();
}

export function authorColor(key: string): string {
  let hash = 0;
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return COLORS[hash % COLORS.length];
}

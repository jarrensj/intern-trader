import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

import { IngestError } from "./errors";

const MAX_BYTES = 1_000_000;
const MAX_REDIRECTS = 4;
const MIN_TEXT = 8;

export interface FetchDeps {
  lookup: (hostname: string) => Promise<string[]>;
  fetch: typeof fetch;
}

export interface FetchedText {
  kind: "text";
  text: string;
  finalUrl: string;
}

export interface FetchedImage {
  kind: "image";
  bytes: Buffer;
  mediaType: string;
  finalUrl: string;
}

const IMAGE_TYPES: Record<string, string> = {
  "image/png": "image/png",
  "image/jpeg": "image/jpeg",
  "image/jpg": "image/jpeg",
  "image/webp": "image/webp",
  "image/gif": "image/gif",
};

export function isPrivateIp(ip: string): boolean {
  const normalized = ip.toLowerCase().split("%")[0];
  if (normalized.includes(":")) {
    if (normalized === "::1" || normalized === "::") return true;
    if (normalized.startsWith("fe80:") || normalized.startsWith("fc") || normalized.startsWith("fd")) return true;
    const mapped = normalized.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateIp(mapped[1]);
    return false;
  }

  const parts = normalized.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function blockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (!host) return true;
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    return true;
  }
  if (host === "metadata.google.internal") return true;
  return false;
}

async function assertPublic(url: URL, deps: FetchDeps): Promise<void> {
  if (blockedHostname(url.hostname) || (isIP(url.hostname) && isPrivateIp(url.hostname))) {
    throw new IngestError("That URL points at a private or local address, so it was not fetched.");
  }
  const addresses = isIP(url.hostname) ? [url.hostname] : await deps.lookup(url.hostname);
  if (addresses.length === 0 || addresses.some((address) => isPrivateIp(address))) {
    throw new IngestError("That URL points at a private or local address, so it was not fetched.");
  }
}

export function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<\/(p|div|h\d|li|tr|br|section|article|table)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

async function defaultLookup(hostname: string): Promise<string[]> {
  if (isIP(hostname)) return [hostname];
  const records = await lookup(hostname, { all: true, verbatim: true });
  return records.map((record) => record.address);
}

async function readLimited(response: Response): Promise<Buffer> {
  const reader = response.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const chunks: Buffer[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      throw new IngestError("That page is too large to read.");
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}

export async function fetchPublicText(
  rawUrl: string,
  deps: Partial<FetchDeps> = {},
  redirects = 0,
): Promise<FetchedText | FetchedImage> {
  if (redirects > MAX_REDIRECTS) {
    throw new IngestError("That page redirected too many times.");
  }
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new IngestError("That URL is not valid.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new IngestError("Only http and https links can be fetched.");
  }
  if (url.username || url.password) {
    throw new IngestError("URLs with embedded credentials are not allowed.");
  }

  const resolved: FetchDeps = {
    lookup: deps.lookup ?? defaultLookup,
    fetch: deps.fetch ?? fetch,
  };
  await assertPublic(url, resolved);

  let response: Response;
  try {
    response = await resolved.fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
      headers: {
        accept: "text/html, text/plain, application/json, image/png, image/jpeg, image/webp, image/gif",
        "user-agent": "intern-trader/0.1",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "request failed";
    throw new IngestError(`Could not fetch that URL (${message}).`);
  }

  if (response.status >= 300 && response.status < 400) {
    const location = response.headers.get("location");
    if (!location) throw new IngestError("The page redirected without a destination.");
    return fetchPublicText(new URL(location, url).toString(), resolved, redirects + 1);
  }
  if (!response.ok) {
    throw new IngestError(`The page returned ${response.status}.`);
  }

  const contentType = (response.headers.get("content-type") ?? "text/plain").split(";")[0].trim().toLowerCase();
  const bytes = await readLimited(response);
  const imageType = IMAGE_TYPES[contentType];
  if (imageType) {
    if (bytes.length > 4 * 1024 * 1024) throw new IngestError("Images need to be under 4 MB.");
    return { kind: "image", bytes, mediaType: imageType, finalUrl: url.toString() };
  }

  const textual =
    contentType.startsWith("text/") ||
    contentType === "application/json" ||
    contentType === "application/xhtml+xml" ||
    contentType === "application/xml";
  if (!textual) {
    throw new IngestError("That link is not a page, a text file, or a supported image.");
  }

  const raw = bytes.toString("utf8");
  const text = contentType.includes("html") || contentType.includes("xml") ? htmlToText(raw) : raw.trim();
  if (text.length < MIN_TEXT) {
    throw new IngestError(
      "This page did not include a readable watchlist. It may be drawn in the browser. Paste the text or a screenshot instead.",
    );
  }
  return { kind: "text", text: text.slice(0, 50_000), finalUrl: url.toString() };
}

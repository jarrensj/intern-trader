import { shortError } from "./format";
import { coerceSourceParse, extractJson, transcriptFrom } from "./schema";
import type { SourceParse } from "./types";

const DEFAULT_BASE = "https://api.openai.com/v1";
const DEFAULT_MODEL = "gpt-4o-mini";

const SYSTEM = `You read trading watchlists, scans, and posts. Extract only what the source says.
Return one JSON object:
{
  "summary": "one or two sentences",
  "transcript": "text read from an image, otherwise empty string",
  "tickers": [
    {
      "symbol": "NVDA",
      "companyName": "NVIDIA or null",
      "bias": "bullish" | "bearish" | "neutral" | null,
      "thesis": "what this person said, or null",
      "levels": [{ "kind": "entry" | "stop" | "target" | "support" | "resistance" | "invalidation" | "other", "price": 140.5, "note": null }],
      "catalysts": ["earnings"],
      "themes": ["semiconductors"],
      "notes": null
    }
  ],
  "themes": [{ "name": "semiconductors", "symbols": ["NVDA"], "note": null }]
}
Rules:
- Symbols are uppercase tickers with no leading $.
- bullish means long/buy, bearish means short/sell/avoid, neutral means a watch with no side, null means the name was only mentioned in passing.
- Do not invent prices, catalysts, or company names. Use null and empty arrays when the source is silent.
- levels.price is a number or null. Use kind "other" when a price has no role.`;

export interface LlmInfo {
  configured: boolean;
  model: string;
  baseUrl: string;
}

export function llmInfo(): LlmInfo {
  return {
    configured: Boolean(process.env.LLM_API_KEY?.trim()),
    model: process.env.LLM_MODEL?.trim() || DEFAULT_MODEL,
    baseUrl: (process.env.LLM_BASE_URL?.trim() || DEFAULT_BASE).replace(/\/$/, ""),
  };
}

function completionsUrl(baseUrl: string): string {
  if (baseUrl.endsWith("/chat/completions")) return baseUrl;
  return `${baseUrl}/chat/completions`;
}

interface ChatMessage {
  role: "system" | "user";
  content: string | Array<Record<string, unknown>>;
}

async function complete(messages: ChatMessage[], jsonMode: boolean): Promise<string> {
  const info = llmInfo();
  const apiKey = process.env.LLM_API_KEY?.trim();
  if (!apiKey) throw new Error("LLM_API_KEY is not set.");

  const body: Record<string, unknown> = {
    model: info.model,
    temperature: 0.1,
    max_tokens: 4096,
    messages,
  };
  if (jsonMode) body.response_format = { type: "json_object" };

  const response = await fetch(completionsUrl(info.baseUrl), {
    method: "POST",
    signal: AbortSignal.timeout(45_000),
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const raw = await response.text();
  if (!response.ok) {
    const error = new Error(`Model request failed (${response.status}): ${raw.slice(0, 240)}`);
    (error as Error & { status?: number }).status = response.status;
    throw error;
  }
  const payload = JSON.parse(raw) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) throw new Error("Model returned an empty response.");
  return content;
}

function userContent(input: { text?: string; image?: { base64: string; mediaType: string } }): ChatMessage["content"] {
  const instruction = input.image
    ? "Read this watchlist screenshot and return the JSON object."
    : "Read this watchlist and return the JSON object.";
  const text = [instruction, input.text?.trim() ? `Source:\n${input.text.trim()}` : ""]
    .filter(Boolean)
    .join("\n\n");
  if (!input.image) return text;
  return [
    { type: "text", text },
    {
      type: "image_url",
      image_url: { url: `data:${input.image.mediaType};base64,${input.image.base64}` },
    },
  ];
}

export async function parseWithLlm(input: {
  text?: string;
  image?: { base64: string; mediaType: string };
}): Promise<{ parse: SourceParse; transcript: string | null }> {
  const messages: ChatMessage[] = [
    { role: "system", content: SYSTEM },
    { role: "user", content: userContent(input) },
  ];

  let content: string;
  try {
    content = await complete(messages, true);
  } catch (error) {
    const status = (error as { status?: number }).status;
    if (status !== 400) throw error;
    content = await complete(messages, false);
  }

  try {
    const json = extractJson(content);
    return { parse: coerceSourceParse(json), transcript: transcriptFrom(json) };
  } catch (error) {
    const repair: ChatMessage[] = [
      ...messages,
      { role: "user", content: `That response was not valid. ${shortError(error)} Return only the JSON object.` },
    ];
    const retry = await complete(repair, true).catch(() => complete(repair, false));
    const json = extractJson(retry);
    return { parse: coerceSourceParse(json), transcript: transcriptFrom(json) };
  }
}

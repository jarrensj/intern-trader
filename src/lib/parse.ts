import { IngestError } from "./errors";
import { shortError } from "./format";
import { parseWatchlistText } from "./heuristic";
import { llmInfo, parseWithLlm } from "./llm";
import type { SourceParse } from "./types";

export interface InterpretedScan {
  parse: SourceParse;
  parser: "llm" | "heuristic";
  warning: string | null;
  transcript: string | null;
}

export async function interpretScan(input: {
  text?: string;
  image?: { base64: string; mediaType: string };
}): Promise<InterpretedScan> {
  if (llmInfo().configured) {
    try {
      const result = await parseWithLlm(input);
      return {
        parse: result.parse,
        parser: "llm",
        warning: null,
        transcript: result.transcript,
      };
    } catch (error) {
      if (input.image) {
        throw new IngestError(`Could not read that screenshot (${shortError(error)}).`);
      }
      return {
        parse: parseWatchlistText(input.text ?? ""),
        parser: "heuristic",
        warning: `The model request failed (${shortError(error)}). Used the offline parser instead.`,
        transcript: null,
      };
    }
  }

  if (input.image) {
    throw new IngestError(
      "Reading a screenshot needs LLM_API_KEY and a vision-capable model. Paste the text, or set the key in .env.local.",
    );
  }

  return {
    parse: parseWatchlistText(input.text ?? ""),
    parser: "heuristic",
    warning: null,
    transcript: null,
  };
}

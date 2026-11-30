import { io } from "next/cache";

import { llmInfo } from "@/lib/llm";

export async function GET() {
  await io();
  const llm = llmInfo();
  return Response.json({
    ok: true,
    llm: llm.configured,
    model: llm.model,
    baseUrl: llm.baseUrl,
    parser: llm.configured ? "llm" : "heuristic",
  });
}

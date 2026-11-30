import { unstable_rethrow } from "next/navigation";

import { IngestError } from "./errors";

export function jsonError(error: unknown): Response {
  unstable_rethrow(error);
  if (error instanceof IngestError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return Response.json({ error: "Something went wrong reading that scan." }, { status: 500 });
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new IngestError("Send a JSON body.");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new IngestError("Send a JSON object.");
  }
  return body as Record<string, unknown>;
}

export function asOptionalString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  return value;
}

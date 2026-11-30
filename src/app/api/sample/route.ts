import { IngestError } from "@/lib/errors";
import { asOptionalString, jsonError } from "@/lib/http";
import { loadSample } from "@/lib/ingest";
import { todayISO } from "@/lib/dates";

export async function POST(request: Request) {
  try {
    const raw = await request.text();
    let date: string | undefined;
    if (raw.trim()) {
      let body: unknown;
      try {
        body = JSON.parse(raw) as unknown;
      } catch {
        throw new IngestError("Send a JSON body.");
      }
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw new IngestError("Send a JSON object.");
      }
      date = asOptionalString((body as Record<string, unknown>).date);
    }
    return Response.json(await loadSample(date || todayISO()), { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}

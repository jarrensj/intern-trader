import { jsonError } from "@/lib/http";
import { removeSource } from "@/lib/ingest";

export async function DELETE(_request: Request, context: { params: Promise<{ date: string; sourceId: string }> }) {
  try {
    const { date, sourceId } = await context.params;
    return Response.json(removeSource(date, sourceId));
  } catch (error) {
    return jsonError(error);
  }
}

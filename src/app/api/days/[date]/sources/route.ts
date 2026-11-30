import { io } from "next/cache";

import { IngestError } from "@/lib/errors";
import { asOptionalString, jsonError, readJson } from "@/lib/http";
import { addSource, getDayView } from "@/lib/ingest";

export async function GET(_request: Request, context: { params: Promise<{ date: string }> }) {
  await io();
  try {
    const { date } = await context.params;
    return Response.json(getDayView(date));
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request, context: { params: Promise<{ date: string }> }) {
  try {
    const { date } = await context.params;
    const body = await readJson(request);
    const author = asOptionalString(body.author);
    if (!author) throw new IngestError("Add a name or handle for whose scan this is.");
    const imageBase64 = asOptionalString(body.imageBase64);
    const result = await addSource({
      date,
      author,
      text: asOptionalString(body.text),
      url: asOptionalString(body.url),
      image: imageBase64
        ? {
            base64: imageBase64,
            mediaType: asOptionalString(body.imageMediaType) || "image/png",
          }
        : undefined,
    });
    return Response.json(result, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}

import { io } from "next/cache";

import { readUpload } from "@/lib/store";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  await io();
  const { id } = await context.params;
  const file = readUpload(id);
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "content-type": file.mediaType,
      "cache-control": "private, max-age=3600",
    },
  });
}

import { io } from "next/cache";

import { jsonError } from "@/lib/http";
import { listDesks } from "@/lib/ingest";

export async function GET() {
  await io();
  try {
    return Response.json({ days: listDesks() });
  } catch (error) {
    return jsonError(error);
  }
}

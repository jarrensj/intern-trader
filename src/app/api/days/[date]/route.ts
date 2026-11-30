import { io } from "next/cache";

import { jsonError } from "@/lib/http";
import { getDayView, removeDay } from "@/lib/ingest";

export async function GET(_request: Request, context: { params: Promise<{ date: string }> }) {
  await io();
  try {
    const { date } = await context.params;
    return Response.json(getDayView(date));
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ date: string }> }) {
  try {
    const { date } = await context.params;
    const removed = removeDay(date);
    if (!removed) return Response.json({ error: "No desk on that day." }, { status: 404 });
    return Response.json({ ok: true, date });
  } catch (error) {
    return jsonError(error);
  }
}

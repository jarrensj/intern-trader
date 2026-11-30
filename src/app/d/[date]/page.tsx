import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { io } from "next/cache";

import { AddSourceForm } from "@/components/AddSourceForm";
import { DailyReportView } from "@/components/DailyReportView";
import { DeleteDayButton } from "@/components/DeleteControls";
import { DeskChrome, DeskFooter } from "@/components/DeskChrome";
import { SourceList } from "@/components/SourceList";
import { formatLongDate, isValidDate } from "@/lib/dates";
import { getDayView } from "@/lib/ingest";

export default function DayPage({ params }: { params: Promise<{ date: string }> }) {
  return (
    <>
      <DeskChrome eyebrow="One day, several scans" />
      <main className="mx-auto w-full min-w-0 max-w-6xl px-5 py-8">
        <Suspense fallback={<p className="text-sm text-ink-soft">Opening the desk…</p>}>
          <DayBody params={params} />
        </Suspense>
      </main>
      <DeskFooter />
    </>
  );
}

async function DayBody({ params }: { params: Promise<{ date: string }> }) {
  await io();
  const { date } = await params;
  if (!isValidDate(date)) notFound();
  const view = getDayView(date);
  const empty = view.sources.length === 0;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-soft">
            <Link href="/" className="hover:text-ink">
              All days
            </Link>
          </p>
          <h1 className="mt-2 text-balance font-display text-4xl leading-none tracking-tight sm:text-5xl">{formatLongDate(date)}</h1>
        </div>
        {view.day ? <DeleteDayButton date={date} /> : null}
      </div>
      <div className={`mt-8 grid min-w-0 gap-8 ${empty ? "" : "lg:grid-cols-[minmax(0,1fr)_20rem]"}`}>
        <div className={empty ? "order-2 min-w-0" : "min-w-0"}>
          <DailyReportView report={view.report} />
        </div>
        <aside className={`min-w-0 space-y-6 ${empty ? "order-1" : ""}`}>
          <AddSourceForm date={date} />
          <SourceList date={date} sources={view.sources} />
        </aside>
      </div>
    </>
  );
}

import { Suspense } from "react";
import Link from "next/link";
import { io } from "next/cache";

import { DeskChrome, DeskFooter } from "@/components/DeskChrome";
import { OpenDeskForm } from "@/components/OpenDeskForm";
import { formatShortDate, todayISO } from "@/lib/dates";
import { joinNames } from "@/lib/format";
import { listDesks } from "@/lib/ingest";

export default function HomePage() {
  return (
    <>
      <DeskChrome />
      <main className="mx-auto grid w-full min-w-0 max-w-6xl gap-12 px-5 py-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(18rem,0.85fr)]">
        <section>
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-soft">Daily comparison</p>
          <h1 className="mt-2 max-w-xl text-balance font-display text-4xl leading-[0.95] tracking-tight sm:text-5xl">
            Whose list overlaps whose.
          </h1>
          <p className="mt-4 max-w-xl text-lg leading-8 text-ink-soft">
            Drop in several people&apos;s scans for the same day. Intern lines up the tickers, then shows where the
            desk agrees and where it splits.
          </p>
          <Suspense fallback={<p className="mt-8 text-sm text-ink-soft">Opening the form…</p>}>
            <TodayForm />
          </Suspense>
        </section>
        <Suspense fallback={<p className="text-sm text-ink-soft">Loading desks…</p>}>
          <RecentDesks />
        </Suspense>
      </main>
      <DeskFooter />
    </>
  );
}

async function TodayForm() {
  await io();
  return <OpenDeskForm initialDate={todayISO()} />;
}

async function RecentDesks() {
  await io();
  const days = listDesks();
  return (
    <section>
      <h2 className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-soft">Recent desks</h2>
      {days.length === 0 ? (
        <p className="mt-4 border border-dashed border-line px-4 py-6 text-sm text-ink-soft">
          No desks yet. Open a day and add two scans, or load the sample.
        </p>
      ) : (
        <ul className="mt-4 space-y-2">
          {days.map((day) => (
            <li key={day.date}>
              <Link href={`/d/${day.date}`} className="block border border-line bg-paper-raised px-4 py-3 hover:border-ink">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-display text-2xl">{formatShortDate(day.date)}</h3>
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-soft">
                    {day.splitCount
                      ? `${day.splitCount} split`
                      : day.overlapCount
                        ? `${day.overlapCount} shared`
                        : "No overlap"}
                  </p>
                </div>
                <p className="mt-1 text-sm text-ink-soft">
                  {day.authors.length ? joinNames(day.authors) : "Empty day"} · {day.sourceCount}{" "}
                  {day.sourceCount === 1 ? "scan" : "scans"}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

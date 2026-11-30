import { authorColor } from "@/lib/authors";
import { formatLevels } from "@/lib/format";
import type { Agreement, AuthorView, Bias, DailyReport, SoloTicker } from "@/lib/types";

const STAMPS: Record<Agreement, { label: string; className: string }> = {
  agree: { label: "Agree", className: "bg-bull-bg text-bull" },
  split: { label: "Split", className: "bg-bear-bg text-bear" },
  levels: { label: "Levels differ", className: "bg-split-bg text-split" },
  thin: { label: "Watch only", className: "bg-thin-bg text-thin" },
};

const BIAS_CLASS: Record<Bias, string> = {
  bullish: "text-bull",
  bearish: "text-bear",
  neutral: "text-ink-soft",
};

function biasText(bias: Bias | null, conflicted: boolean): string {
  if (conflicted) return "Conflicting notes";
  if (bias === "bullish") return "Bullish";
  if (bias === "bearish") return "Bearish";
  if (bias === "neutral") return "Watching";
  return "No side";
}

function AuthorLine({ author }: { author: AuthorView }) {
  const color = authorColor(author.authorKey);
  const levels = formatLevels(author.levels);
  return (
    <li className="grid gap-1 border-t border-line px-4 py-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-3">
      <p className="flex items-center gap-2 font-medium" style={{ color }}>
        <span className="inline-block size-2 shrink-0 rounded-full" style={{ background: color }} aria-hidden />
        {author.author}
      </p>
      <div className="min-w-0">
        <p className={author.bias ? BIAS_CLASS[author.bias] : "text-ink-soft"}>
          {biasText(author.bias, author.conflicted)}
          {levels ? <span className="text-ink"> · {levels}</span> : null}
        </p>
        {author.thesis ? <p className="mt-1 text-sm leading-6 text-ink-soft">{author.thesis}</p> : null}
        {author.catalysts.length > 0 ? (
          <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.14em] text-ink-soft">
            {author.catalysts.join(" · ")}
          </p>
        ) : null}
      </div>
    </li>
  );
}

function SoloRow({ solo }: { solo: SoloTicker }) {
  return (
    <tr className="border-t border-line align-top">
      <th scope="row" className="px-3 py-2 text-left font-mono font-medium">
        {solo.symbol}
        {solo.companyName ? <span className="mt-0.5 block font-sans text-xs font-normal text-ink-soft">{solo.companyName}</span> : null}
      </th>
      <td className="px-3 py-2" style={{ color: authorColor(solo.authorKey) }}>
        {solo.author}
      </td>
      <td className={`px-3 py-2 ${solo.bias ? BIAS_CLASS[solo.bias] : "text-ink-soft"}`}>
        {biasText(solo.bias, solo.conflicted)}
      </td>
      <td className="px-3 py-2 text-ink-soft">{formatLevels(solo.levels) || "—"}</td>
      <td className="px-3 py-2 text-ink-soft">{solo.thesis || solo.notes || ""}</td>
    </tr>
  );
}

export function DailyReportView({ report }: { report: DailyReport }) {
  const splits = report.overlaps.filter((overlap) => overlap.agreement === "split").length;
  return (
    <div className="space-y-10">
      <p className="max-w-3xl text-pretty font-display text-2xl leading-snug text-ink">{report.summary}</p>
      <p className="text-sm text-ink-soft">
        {report.authorCount} {report.authorCount === 1 ? "person" : "people"} · {report.tickerCount}{" "}
        {report.tickerCount === 1 ? "name" : "names"}
        {splits ? ` · ${splits} split` : ""}
      </p>

      <section>
        <h2 className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-soft">Where they overlap</h2>
        <p className="mt-2 max-w-2xl text-sm text-ink-soft">
          Names on more than one list. Stamps compare side and price. The words sit under each person.
        </p>
        {report.overlaps.length === 0 ? (
          <p className="mt-4 border border-dashed border-line px-4 py-6 text-sm text-ink-soft">
            {report.tickerCount === 0
              ? "Nothing to compare yet."
              : "No shared names yet. Add another person's list to see agreement and splits."}
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            {report.overlaps.map((overlap) => {
              const stamp = STAMPS[overlap.agreement];
              return (
                <article key={overlap.symbol} className="border border-line bg-paper-raised">
                  <header className="flex flex-wrap items-baseline justify-between gap-3 px-4 py-3">
                    <div className="flex flex-wrap items-baseline gap-3">
                      <h3 className="font-mono text-xl">{overlap.symbol}</h3>
                      {overlap.companyName ? <span className="text-sm text-ink-soft">{overlap.companyName}</span> : null}
                    </div>
                    <span className={`px-2 py-1 font-mono text-[11px] uppercase tracking-[0.14em] ${stamp.className}`}>
                      {stamp.label}
                    </span>
                  </header>
                  <p className="px-4 pb-3 text-sm leading-6 text-pretty">{overlap.why}</p>
                  <ul>
                    {overlap.authors.map((author) => (
                      <AuthorLine key={author.authorKey} author={author} />
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {report.solos.length > 0 ? (
        <section className="min-w-0">
          <h2 className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-soft">Only one person</h2>
          <ul className="mt-4 space-y-2 sm:hidden">
            {report.solos.map((solo) => (
              <li key={`${solo.authorKey}-${solo.symbol}`} className="border border-line bg-paper-raised px-3 py-3">
                <p className="font-mono text-base">
                  {solo.symbol}
                  {solo.companyName ? <span className="ml-2 font-sans text-sm text-ink-soft">{solo.companyName}</span> : null}
                </p>
                <p className="mt-1 text-sm" style={{ color: authorColor(solo.authorKey) }}>
                  {solo.author}
                  <span className={solo.bias ? `ml-2 ${BIAS_CLASS[solo.bias]}` : "ml-2 text-ink-soft"}>
                    {biasText(solo.bias, solo.conflicted)}
                  </span>
                </p>
                {formatLevels(solo.levels) ? <p className="mt-1 text-sm text-ink-soft">{formatLevels(solo.levels)}</p> : null}
                {solo.thesis || solo.notes ? <p className="mt-1 text-sm leading-6 text-ink-soft">{solo.thesis || solo.notes}</p> : null}
              </li>
            ))}
          </ul>
          <div className="mt-4 hidden max-w-full overflow-x-auto border border-line sm:block">
            <table className="w-full min-w-[40rem] text-sm">
              <thead className="bg-paper text-left font-mono text-[11px] uppercase tracking-[0.14em] text-ink-soft">
                <tr>
                  <th className="px-3 py-2 font-medium">Ticker</th>
                  <th className="px-3 py-2 font-medium">Who</th>
                  <th className="px-3 py-2 font-medium">Side</th>
                  <th className="px-3 py-2 font-medium">Levels</th>
                  <th className="px-3 py-2 font-medium">Note</th>
                </tr>
              </thead>
              <tbody>
                {report.solos.map((solo) => (
                  <SoloRow key={`${solo.authorKey}-${solo.symbol}`} solo={solo} />
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {report.themes.length > 0 ? (
        <section>
          <h2 className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-soft">Themes</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {report.themes.map((theme) => (
              <li key={theme.name} className="border border-line bg-paper-raised px-3 py-2">
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-soft">{theme.name}</p>
                <p className="mt-1 font-mono text-sm">{theme.symbols.join("  ")}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

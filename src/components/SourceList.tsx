import { DeleteSourceButton } from "@/components/DeleteControls";
import type { PublicSource } from "@/lib/types";

function parserLabel(source: PublicSource): string {
  if (source.parser === "llm") return "Model";
  if (source.parser === "heuristic") return "Offline parser";
  return "Unread";
}

export function SourceList({ date, sources }: { date: string; sources: PublicSource[] }) {
  if (sources.length === 0) return null;
  return (
    <section className="space-y-3">
      <h2 className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-soft">Sources</h2>
      {sources.map((source) => (
        <article key={source.id} className="min-w-0 border border-line bg-paper-raised p-3">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-medium">{source.author}</h3>
            <DeleteSourceButton date={date} id={source.id} />
          </div>
          <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.14em] text-ink-soft">
            {source.inputType} · {parserLabel(source)} · {source.parsed?.tickers.length ?? 0} names
          </p>
          {source.parseWarning ? <p className="mt-2 text-sm text-split">{source.parseWarning}</p> : null}
          {source.parseError ? <p className="mt-2 text-sm text-bear">{source.parseError}</p> : null}
          {source.parsed?.summary ? <p className="mt-2 text-sm leading-6">{source.parsed.summary}</p> : null}
          {source.sourceUrl ? (
            <a href={source.sourceUrl} target="_blank" rel="noreferrer" className="mt-2 block truncate text-sm text-accent underline">
              {source.sourceUrl}
            </a>
          ) : null}
          {source.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={source.imageUrl} alt="" className="mt-3 max-h-40 border border-line" />
          ) : null}
          {source.rawText ? (
            <details className="mt-2">
              <summary className="cursor-pointer text-sm text-ink-soft">Original text</summary>
              <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap font-sans text-xs leading-5 text-ink-soft">
                {source.rawText}
              </pre>
            </details>
          ) : null}
        </article>
      ))}
    </section>
  );
}

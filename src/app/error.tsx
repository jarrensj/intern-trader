"use client";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-5 py-16">
      <h1 className="font-display text-4xl">The desk hit a problem.</h1>
      <p className="mt-3 text-sm text-ink-soft">{error.message}</p>
      <button type="button" onClick={reset} className="mt-6 bg-ink px-4 py-2 text-sm text-paper">
        Try again
      </button>
    </main>
  );
}

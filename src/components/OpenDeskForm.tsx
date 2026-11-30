"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function OpenDeskForm({ initialDate }: { initialDate: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function chosenDate(form: HTMLFormElement): string {
    const value = String(new FormData(form).get("date") || "");
    return value || initialDate;
  }

  async function loadSample(form: HTMLFormElement) {
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/sample", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ date: chosenDate(form) }),
      });
      const body = (await response.json()) as { error?: string; date?: string };
      if (!response.ok) throw new Error(body.error || "Could not load the sample.");
      router.push(`/d/${body.date}`);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load the sample.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      className="mt-8 flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        router.push(`/d/${chosenDate(event.currentTarget)}`);
      }}
    >
      <label className="block max-w-xs">
        <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-soft">Day</span>
        <input
          name="date"
          type="date"
          required
          defaultValue={initialDate}
          suppressHydrationWarning
          className="mt-1 w-full border border-line bg-paper-raised px-3 py-2 text-sm"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="bg-ink px-4 py-2 text-sm font-medium text-paper hover:bg-accent">
          Open this day
        </button>
        <button
          type="button"
          onClick={(event) => loadSample(event.currentTarget.form!)}
          disabled={pending}
          className="border border-line bg-paper-raised px-4 py-2 text-sm hover:border-ink disabled:opacity-50"
        >
          {pending ? "Loading sample…" : "Load a sample desk"}
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-bear">
          {error}
        </p>
      ) : (
        <p className="max-w-md text-sm text-ink-soft">
          The sample is three fictional scans for the date above, parsed on this machine.
        </p>
      )}
    </form>
  );
}

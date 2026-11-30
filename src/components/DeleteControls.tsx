"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function DeleteSourceButton({ date, id }: { date: string; id: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  return (
    <button
      type="button"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        await fetch(`/api/days/${date}/sources/${id}`, { method: "DELETE" });
        router.refresh();
        setPending(false);
      }}
      className="text-xs text-ink-soft underline-offset-2 hover:text-bear hover:underline disabled:opacity-50"
    >
      {pending ? "Removing…" : "Remove"}
    </button>
  );
}

export function DeleteDayButton({ date }: { date: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  return (
    <button
      type="button"
      disabled={pending}
      onClick={async () => {
        if (!window.confirm("Remove this day and every scan on it?")) return;
        setPending(true);
        await fetch(`/api/days/${date}`, { method: "DELETE" });
        router.push("/");
        router.refresh();
      }}
      className="text-sm text-ink-soft underline-offset-2 hover:text-bear hover:underline disabled:opacity-50"
    >
      {pending ? "Removing…" : "Remove this day"}
    </button>
  );
}

import Link from "next/link";

import { DeskChrome } from "@/components/DeskChrome";

export default function NotFound() {
  return (
    <>
      <DeskChrome />
      <main className="mx-auto max-w-6xl px-5 py-16">
        <h1 className="font-display text-4xl">That page is not on the desk.</h1>
        <p className="mt-3 text-ink-soft">Dates look like 2026-11-30.</p>
        <Link href="/" className="mt-6 inline-block text-sm text-accent underline">
          Back to the desks
        </Link>
      </main>
    </>
  );
}

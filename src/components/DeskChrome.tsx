import Link from "next/link";

export function DeskChrome({ eyebrow = "Scan desk" }: { eyebrow?: string }) {
  return (
    <header className="bg-mast text-mast-ink">
      <div className="mx-auto flex max-w-6xl items-baseline justify-between gap-4 px-5 py-4">
        <Link href="/" className="font-display text-3xl leading-none tracking-tight">
          Intern
        </Link>
        <p className="text-sm text-mast-ink/70">{eyebrow}</p>
      </div>
      <div className="h-1 bg-rule" />
    </header>
  );
}

export function DeskFooter() {
  return (
    <footer className="mx-auto max-w-6xl px-5 py-10 text-sm text-ink-soft">
      Local desk. Scans stay in a database on this machine. Links are fetched here, and private addresses are refused.
    </footer>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

type Mode = "text" | "url" | "image";

async function fileToBase64(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function AddSourceForm({ date }: { date: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("text");
  const [author, setAuthor] = useState("");
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const previewRef = useRef<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function replacePreview(next: string | null) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = next;
    setPreview(next);
  }

  function takeImage(file: File | null) {
    if (!file) return;
    setMode("image");
    setImage(file);
    replacePreview(URL.createObjectURL(file));
    setError(null);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const payload: Record<string, string> = { author };
      if (mode === "text") payload.text = text;
      if (mode === "url") payload.url = url;
      if (mode === "image") {
        if (!image) throw new Error("Choose or paste a screenshot.");
        payload.imageBase64 = await fileToBase64(image);
        payload.imageMediaType = image.type || "image/png";
      }
      const response = await fetch(`/api/days/${date}/sources`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(body.error || "Could not read that scan.");
      setText("");
      setUrl("");
      setImage(null);
      replacePreview(null);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not read that scan.");
    } finally {
      setPending(false);
    }
  }

  const modes: Array<{ id: Mode; label: string }> = [
    { id: "text", label: "Paste" },
    { id: "url", label: "Link" },
    { id: "image", label: "Screenshot" },
  ];

  return (
    <form
      onSubmit={onSubmit}
      onPaste={(event) => {
        const items = event.clipboardData?.items;
        if (!items) return;
        for (const item of items) {
          if (item.type.startsWith("image/")) {
            event.preventDefault();
            takeImage(item.getAsFile());
            return;
          }
        }
      }}
      className="border border-line bg-paper-raised p-4"
    >
      <h2 className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-soft">Add a scan</h2>
      <label className="mt-3 block">
        <span className="text-sm">Whose list</span>
        <input
          required
          value={author}
          onChange={(event) => setAuthor(event.target.value)}
          placeholder="@maya"
          className="mt-1 w-full border border-line bg-paper px-3 py-2 text-sm"
        />
      </label>
      <div className="mt-3 flex gap-1" role="tablist" aria-label="How to add the scan">
        {modes.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={mode === item.id}
            onClick={() => setMode(item.id)}
            className={`px-3 py-1.5 text-sm ${mode === item.id ? "bg-ink text-paper" : "border border-line"}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      {mode === "text" ? (
        <textarea
          required
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={8}
          placeholder={"NVDA long entry 142 stop 136 target 160\nTSLA short below 250"}
          className="mt-3 w-full border border-line bg-paper px-3 py-2 text-sm leading-6"
        />
      ) : null}
      {mode === "url" ? (
        <input
          required
          type="url"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://"
          className="mt-3 w-full border border-line bg-paper px-3 py-2 text-sm"
        />
      ) : null}
      {mode === "image" ? (
        <div className="mt-3">
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={(event) => takeImage(event.target.files?.[0] ?? null)}
            className="block w-full text-sm"
          />
          {preview ? (
            // User-supplied screenshots are local blobs, not remote optimized assets.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="Screenshot to read" className="mt-3 max-h-48 border border-line" />
          ) : (
            <p className="mt-2 text-sm text-ink-soft">Paste a screenshot or choose a file. Reading images uses the vision model.</p>
          )}
        </div>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="mt-3 bg-ink px-4 py-2 text-sm font-medium text-paper hover:bg-accent disabled:opacity-50"
      >
        {pending ? "Reading the scan…" : "Add to this day"}
      </button>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-bear">
          {error}
        </p>
      ) : (
        <p className="mt-2 text-xs text-ink-soft">A pasted screenshot lands in the image tab.</p>
      )}
    </form>
  );
}

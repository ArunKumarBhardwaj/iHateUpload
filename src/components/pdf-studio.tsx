"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, RotateCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setHandoff, takeHandoff } from "@/lib/handoff";
import { renderPdfPages } from "@/lib/preview";
import { downloadBlob } from "@/lib/utils";
import type { StudioPage } from "@/lib/page-tools/studio";

type Page = StudioPage & { id: string; selected: boolean; url?: string };

export function PdfStudio() {
  const [pages, setPages] = useState<Page[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const urls = useRef(new Set<string>());
  const selected = pages.filter(p => p.selected);

  async function add(files: File[]) {
    setBusy(true);
    setError("");
    try {
      const { PDFDocument } = await import("@cantoo/pdf-lib");
      for (const file of files) {
        const pdf = await PDFDocument.load(await file.arrayBuffer());
        const items: Page[] = pdf.getPageIndices().map(index => ({ file, index, turn: 0, id: crypto.randomUUID(), selected: false }));
        await renderPdfPages(file, items.map(p => p.index + 1), (number, thumb) => {
          if (thumb.status === "ready") {
            items[number - 1].url = thumb.url;
            urls.current.add(thumb.url);
          }
        }, () => false);
        setPages(previous => [...previous, ...items]);
      }
    } catch {
      setError("Could not read this document. Choose an unlocked PDF.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const pending = takeHandoff();
    if (pending) queueMicrotask(() => void add(pending.files));
    const resources = urls.current;
    return () => resources.forEach(url => URL.revokeObjectURL(url));
  }, []);

  function move(from: number, to: number) {
    const next = pages.slice();
    next.splice(to, 0, ...next.splice(from, 1));
    setPages(next);
  }

  async function save(mode: "all" | "selected" | "edit") {
    setBusy(true);
    setError("");
    try {
      const { studioPdf } = await import("@/lib/page-tools/studio");
      const bytes = await studioPdf(mode === "selected" ? selected : pages);
      const file = new File([new Uint8Array(bytes)], mode === "selected" ? "selection.pdf" : "studio.pdf", { type: "application/pdf" });
      if (mode === "edit") {
        setHandoff({ files: [file], from: "pdf-studio" });
        router.push("/tools/edit-pdf");
      } else downloadBlob(file, file.name);
    } catch {
      setError("Could not export these pages. Try fewer pages at once.");
    } finally {
      setBusy(false);
    }
  }

  return <fieldset disabled={busy} className="min-w-0 space-y-5 rounded-2xl border bg-card p-5">
    <div className="flex flex-wrap items-center gap-2">
      <label className="cursor-pointer rounded-xl bg-primary px-4 py-2 font-medium text-primary-foreground focus-within:ring-2">
        {busy ? "Working…" : "Add PDFs"}
        <input className="sr-only" type="file" multiple accept=".pdf,application/pdf" onChange={e => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          void add(files);
        }} />
      </label>
      {!!pages.length && <>
        <Button variant="outline" onClick={() => save("all")}>Save PDF</Button>
        <Button variant="outline" onClick={() => save("selected")} disabled={!selected.length}>Extract selected ({selected.length})</Button>
        <Button variant="outline" onClick={() => save("edit")}>Continue to PDF Editor</Button>
      </>}
    </div>
    {error && <p role="alert">{error}</p>}
    <p className="text-sm text-muted-foreground">Add one or more PDFs. Use the arrows to reorder pages or select pages to save separately.</p>
    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,11rem),1fr))] gap-3">
      {pages.map((page, i) => <div key={page.id} className="min-w-0 rounded-xl border bg-background p-2 has-checked:border-signal">
        <label className="block cursor-pointer">
          <span className="flex items-center gap-2 text-sm"><input type="checkbox" checked={page.selected} onChange={() => setPages(pages.map(p => p === page ? { ...p, selected: !p.selected } : p))} /> Page {i + 1}</span>
          <span className="my-2 block aspect-square bg-contain bg-center bg-no-repeat" style={{ backgroundImage: page.url && "url(" + page.url + ")", transform: "rotate(" + page.turn + "deg)" }} />
          <span className="block truncate text-xs">{page.index + 1} · {page.file.name}</span>
        </label>
        <div className="mt-2 flex justify-between">
          <Button size="icon" variant="ghost" aria-label="Move earlier" disabled={!i} onClick={() => move(i, i - 1)}><ArrowLeft /></Button>
          <Button size="icon" variant="ghost" aria-label="Move later" disabled={i === pages.length - 1} onClick={() => move(i, i + 1)}><ArrowRight /></Button>
          <Button size="icon" variant="ghost" aria-label="Rotate page" onClick={() => setPages(pages.map(p => p === page ? { ...p, turn: (p.turn + 90) % 360 } : p))}><RotateCw /></Button>
          <Button size="icon" variant="ghost" aria-label="Remove page" onClick={() => {
            if (page.url) { URL.revokeObjectURL(page.url); urls.current.delete(page.url); }
            setPages(pages.filter(p => p !== page));
          }}><Trash2 /></Button>
        </div>
      </div>)}
    </div>
  </fieldset>;
}

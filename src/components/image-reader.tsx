"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { takeHandoff } from "@/lib/handoff";
import { cellsFromWords, columnBreaks, type Word } from "@/lib/image-ocr";
import { decodePicture } from "@/lib/image-tools/decode";
import { newCanvas } from "@/lib/image-tools/effects";
import { createOcrWorker } from "@/lib/tesseract";
import { SCAN_LANGUAGES } from "@/lib/scan/types";
import { downloadBlob } from "@/lib/utils";

export function ImageToText() { return <ImageReader table={false} />; }
export function ImageToExcel() { return <ImageReader table />; }

function ImageReader({ table }: { table: boolean }) {
  const [image, setImage] = useState<HTMLCanvasElement>();
  const [language, setLanguage] = useState("eng");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [words, setWords] = useState<Word[]>([]);
  const [cuts, setCuts] = useState<number[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [text, setText] = useState("");
  const [edited, setEdited] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const worker = useRef<Awaited<ReturnType<typeof createOcrWorker>> | null>(null);
  const job = useRef(0);

  function stop() {
    job.current++;
    void worker.current?.terminate();
    worker.current = null;
  }

  async function open(file: File) {
    if (edited && !window.confirm("Open a new image and discard your edits?")) return;
    const id = ++job.current;
    setBusy("Opening image…");
    setMessage("");
    try {
      const decoded = await decodePicture(file, 3200);
      if (job.current !== id) return;
      setImage(decoded.canvas);
      setRows([]); setCuts([]); setWords([]); setText(""); setEdited(false);
    } catch {
      if (job.current === id) setMessage("Could not read the image. Try PNG or JPG.");
    } finally {
      if (job.current === id) setBusy("");
    }
  }

  const openFromEvent = useEffectEvent(open);

  useEffect(() => {
    const file = takeHandoff()?.files[0];
    if (file) queueMicrotask(() => void openFromEvent(file));
  }, []);

  useEffect(() => stop, []);

  useEffect(() => {
    const paste = (event: ClipboardEvent) => {
      const file = event.clipboardData?.files[0];
      if (!busy && file?.type.startsWith("image/")) {
        event.preventDefault();
        void openFromEvent(file);
      }
    };
    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
  }, [busy]);

  useEffect(() => {
    if (!image || !preview.current) return;
    const canvas = preview.current;
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext("2d")?.drawImage(image, 0, 0);
  }, [image]);

  function regroup(next: number[]) {
    if (edited && !window.confirm("Rebuild columns from the scan? This replaces your cell edits.")) return;
    try {
      setRows(cellsFromWords(words, next));
      setCuts(next);
      setEdited(false);
      setMessage("");
    } catch (error) { setMessage((error as Error).message); }
  }

  async function scan() {
    if (!image || busy) return;
    if (edited && !window.confirm("Scan again and replace your edits?")) return;
    const id = ++job.current;
    setBusy("Loading recognition on this device…");
    setMessage("");
    try {
      const scale = Math.min(2, 3200 / Math.max(image.width, image.height));
      const { canvas, ctx } = newCanvas(image.width * scale, image.height * scale);
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const engine = await createOcrWorker(language, { logger: event => {
        if (job.current === id && event.status === "recognizing text") setBusy("Reading " + Math.round(event.progress * 100) + "%");
      }});
      if (job.current !== id) { void engine.terminate(); return; }
      worker.current = engine;
      if (table) {
        const [{ PSM }, { eraseRules, keepShortWords }, { ocrBlocksToItems }] = await Promise.all([
          import("tesseract.js"), import("@/lib/pdf-to-excel/ocr"), import("@/lib/pdf-to-word/ocr"),
        ]);
        if (job.current !== id) return;
        const pixels = ctx.getImageData(0,0,canvas.width,canvas.height);
        // A cropped screenshot can have tall letter stems relative to its height.
        if (eraseRules(pixels.data, canvas.width, canvas.height, 100)) ctx.putImageData(pixels,0,0);
        await engine.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
        const { data } = await engine.recognize(canvas, {}, { blocks: true });
        if (job.current !== id) return;
        keepShortWords(data.blocks);
        const found = ocrBlocksToItems(data.blocks, scale, image.height);
        if (!found.length) throw Error("No table text found. Try a clearer crop.");
        const columns = columnBreaks(found);
        setRows(cellsFromWords(found, columns));
        setWords(found);
        setCuts(columns);
      } else {
        const { data } = await engine.recognize(canvas);
        if (job.current !== id) return;
        if (!data.text.trim()) throw Error("No text found. Check the language or try a clearer image.");
        setText(data.text.trim());
      }
      setEdited(false);
    } catch (error) {
      if (job.current === id) setMessage((error as Error).message || "Could not read this image.");
    } finally {
      if (job.current === id) { stop(); setBusy(""); }
    }
  }

  async function downloadExcel() {
    try {
      const { workbook } = await import("@/lib/data-convert/to-excel");
      downloadBlob(workbook(rows), "image-table.xlsx");
    } catch (error) { setMessage((error as Error).message); }
  }

  return (
    <section className="min-w-0 space-y-4 rounded-2xl border border-ink/10 bg-card p-4 sm:p-6">
      <input ref={picker} type="file" accept="image/*" className="hidden" aria-label="Source image"
        onChange={e => { const file = e.target.files?.[0]; if (file) void open(file); e.target.value = ""; }} />
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm font-medium">Language
          <select className="ml-2 max-w-44 rounded-lg border border-ink/15 bg-card p-2" value={language}
            disabled={!!busy} onChange={e => setLanguage(e.target.value)}>
            {SCAN_LANGUAGES.map(l => <option value={l.id} key={l.id}>{l.title}</option>)}
            <option value="eng+hin">English + Hindi</option>
          </select>
        </label>
        {image && <Button variant="outline" disabled={!!busy} onClick={() => picker.current?.click()}>Change image</Button>}
        {image && !busy && <Button onClick={scan}>{table ? "Extract table" : "Extract text"}</Button>}
        {busy && <Button variant="outline" onClick={() => { stop(); setBusy(""); }}>Cancel</Button>}
      </div>
      <div className="grid min-h-56 place-items-center rounded-xl border border-dashed border-ink/20 bg-secondary/50 p-4"
        onDragOver={e => e.preventDefault()} onDrop={e => {
          e.preventDefault();
          const file = e.dataTransfer.files[0];
          if (!busy && file) void open(file);
        }}>
        {!image ? <div className="space-y-3 text-center">
          <Button disabled={!!busy} onClick={() => picker.current?.click()}><ImagePlus />Choose image</Button>
          <p className="text-sm text-muted-foreground">Drop a photo or paste a screenshot here</p>
        </div> : <div className="relative max-w-full">
          <canvas ref={preview} aria-label="Image preview" className={"block max-h-[48dvh] max-w-full " + (words.length ? "cursor-crosshair" : "")}
            onClick={e => {
              if (!words.length || busy) return;
              const bounds = e.currentTarget.getBoundingClientRect();
              const x = (e.clientX - bounds.left) / bounds.width * image.width;
              regroup([...cuts, x].sort((a,b) => a-b));
            }} />
          {cuts.map((cut,i) => <div key={i} className="pointer-events-none absolute inset-y-0 border-l-2 border-signal"
            style={{left: cut / image.width * 100 + "%"}}>
            <button aria-label={"Remove divider " + (i+1)} disabled={!!busy}
              className="pointer-events-auto absolute -top-3 -left-3 grid size-6 place-items-center rounded-full bg-signal text-white"
              onClick={() => regroup(cuts.filter((_,j) => j !== i))}><X size={15} /></button>
          </div>)}
        </div>}
      </div>
      <p role="status" className="text-sm text-muted-foreground">{busy || message || (words.length ?
        "Click the image to split a column. Remove a blue divider to merge. Review the cells before downloading." :
        "Images stay on this device. Check recognized text for errors.")}</p>
      {table && rows.length > 0 && <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm">{rows.length} rows · {cuts.length+1} columns</span>
          <Button disabled={!!busy} onClick={downloadExcel}>Download Excel</Button>
        </div>
        <div className="max-h-96 overflow-auto rounded-lg border border-ink/15">
          <table className="w-full text-sm"><tbody>{rows.map((row,i) => <tr key={i} className="first:bg-secondary">
            {row.map((cell,j) => <td className="border border-ink/10" key={j}>
              <input className="w-full min-w-28 p-2 focus:bg-card" aria-label={`Row ${i+1} column ${j+1}`}
                value={cell} disabled={!!busy} onChange={e => {
                  const next = rows.slice(); next[i] = row.slice(); next[i][j] = e.target.value;
                  setRows(next); setEdited(true);
                }} />
            </td>)}
          </tr>)}</tbody></table>
        </div>
      </div>}
      {!table && (text || edited) && <>
        <textarea dir="auto" aria-label="Recognized text" value={text} disabled={!!busy}
          onChange={e => { setText(e.target.value); setEdited(true); setMessage(""); }}
          className="min-h-56 w-full rounded-xl border border-ink/15 p-3" />
        <div className="flex flex-wrap gap-2">
          <Button disabled={!text || !!busy} onClick={async () => {
            try { await navigator.clipboard.writeText(text); setMessage("Copied to clipboard."); }
            catch { setMessage("Select the text and copy it manually."); }
          }}>Copy text</Button>
          <Button disabled={!text || !!busy} variant="outline" onClick={() => downloadBlob(new Blob([text], { type:"text/plain;charset=utf-8" }),"recognized.txt")}>Download TXT</Button>
        </div>
      </>}
    </section>
  );
}

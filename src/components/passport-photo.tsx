"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider, ColourField } from "@/components/workbench/controls";
import { takeHandoff } from "@/lib/handoff";
import { decodePicture } from "@/lib/image-tools/decode";
import { newCanvas } from "@/lib/image-tools/effects";
import { papers, portraitCrop, printSheet, sheetLayout, specs } from "@/lib/passport";
import { downloadBlob } from "@/lib/utils";

const field = "mt-1.5 block h-11 w-full rounded-xl border border-ink/15 bg-card px-3 text-sm";
const centered = { zoom: 100, x: 50, y: 50 };

export function PassportPhoto() {
  const [source, setSource] = useState<HTMLCanvasElement>();
  const [mask, setMask] = useState<HTMLCanvasElement>();
  const [color, setColor] = useState("#ffffff");
  const [position, setPosition] = useState(centered);
  const [specIndex, setSpecIndex] = useState(0);
  const [paperIndex, setPaperIndex] = useState(0);
  const [guides, setGuides] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const worker = useRef<Worker | null>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const drag = useRef<{ x: number; y: number; start: typeof centered } | null>(null);
  const spec = specs[specIndex], paper = papers[paperIndex];
  const [width,height] = spec.pixels;
  const { zoom, x, y } = position;
  const crop = source && portraitCrop(source, spec.pixels, zoom / 100, x, y);

  async function open(file: File) {
    setBusy("Opening photo…");
    setError("");
    try {
      const decoded = await decodePicture(file, 4096);
      setSource(decoded.canvas);
      setMask(undefined);
      setPosition(centered);
    } catch {
      setError("Could not open this photo. Try a JPG or PNG.");
    } finally {
      setBusy("");
    }
  }

  useEffect(() => {
    const file = takeHandoff()?.files[0];
    if (file) queueMicrotask(() => void open(file));
    return () => worker.current?.terminate();
  }, []);

  useEffect(() => {
    const canvas = preview.current;
    if (!source || !canvas) return;
    const rect = portraitCrop(source, spec.pixels, zoom / 100, x, y);
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, width, height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, rect.left, rect.top, rect.width, rect.height, 0, 0, width, height);
    if (mask) {
      ctx.globalCompositeOperation = "destination-in";
      const sx = mask.width / source.width, sy = mask.height / source.height;
      ctx.drawImage(mask, rect.left * sx, rect.top * sy, rect.width * sx, rect.height * sy, 0, 0, width, height);
    }
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = mask ? color : "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = "source-over";
  }, [source, spec, width, height, zoom, x, y, mask, color]);

  function stop() {
    worker.current?.terminate();
    worker.current = null;
    setBusy("");
  }

  function replaceBackground() {
    if (!source) return;
    setError("");
    setBusy("Removing background on this device…");
    function failed() {
      stop();
      setError("Could not load the background model. Check your connection and retry.");
    }
    try {
      const { canvas, ctx } = newCanvas(320, 320);
      ctx.drawImage(source, 0, 0, 320, 320);
      const image = ctx.getImageData(0, 0, 320, 320);
      const task = new Worker("/image-ai/ai.worker.js");
      worker.current = task;
      task.onerror = failed;
      task.onmessage = ({ data }) => {
        if (worker.current !== task) return;
        if (data.error?.startsWith("No clear subject")) {
          stop();
          setError("No clear subject found. Try a portrait with a simpler background.");
          return;
        }
        if (!data.image) return failed();
        ctx.putImageData(data.image, 0, 0);
        setMask(canvas);
        stop();
      };
      task.postMessage({ image, scale: 1 }, [image.data.buffer]);
    } catch {
      failed();
    }
  }

  async function save(sheet: boolean) {
    const canvas = preview.current;
    if (!canvas) return;
    setError("");
    setBusy("Preparing download…");
    try {
      const jpg = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.95));
      if (!jpg) throw new Error();
      if (sheet && spec.mm) {
        const bytes = await printSheet(new Uint8Array(await jpg.arrayBuffer()), paper, spec.mm);
        downloadBlob(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }), "id-photo-sheet.pdf");
      } else {
        downloadBlob(jpg, `id-photo-${width}x${height}.jpg`);
      }
    } catch {
      setError("Could not create the download. Try a smaller source photo.");
    } finally {
      setBusy("");
    }
  }

  return (
    <section className="grid min-w-0 overflow-hidden rounded-2xl border border-ink/10 bg-card lg:grid-cols-[1fr_22rem]">
      <div className="flex min-w-0 flex-col items-center justify-center gap-4 bg-secondary/60 p-5">
        <input ref={picker} type="file" className="hidden" accept="image/*" aria-label="Portrait file"
          disabled={!!busy} onChange={event => {
            const file = event.target.files?.[0];
            if (file) void open(file);
            event.target.value = "";
          }} />
        {source && crop ? (
          <>
            <div className="relative overflow-hidden shadow-lg" style={{ width: `min(100%, 22rem, ${48 * width / height}dvh)` }}>
              <canvas ref={preview} width={width} height={height} aria-label="Cropped portrait"
                className="block h-auto w-full touch-none cursor-grab active:cursor-grabbing"
                onPointerDown={e => {
                  if (busy) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  drag.current = { x: e.clientX, y: e.clientY, start: position };
                }}
                onLostPointerCapture={() => { drag.current = null; }}
                onPointerMove={e => {
                  const d = drag.current;
                  if (!d || busy) return;
                  const bounds = e.currentTarget.getBoundingClientRect();
                  const shift = (initial: number, delta: number, span: number) =>
                    span < 0.01 ? initial : Math.max(0, Math.min(100, initial - delta * 100 / span));
                  setPosition({
                    zoom,
                    x: shift(d.start.x, e.clientX - d.x, bounds.width * (source.width / crop.width - 1)),
                    y: shift(d.start.y, e.clientY - d.y, bounds.height * (source.height / crop.height - 1)),
                  });
                }} />
              {guides && <div aria-hidden className="pointer-events-none absolute inset-0 drop-shadow">
                <div className="absolute inset-y-0 left-1/2 border-l border-dashed border-white/80" />
                <div className="absolute inset-x-0 top-[43%] border-t border-dashed border-white/80" />
              </div>}
            </div>
            <p className="text-center text-sm">Drag to position · {width} × {height} px</p>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={guides}
              onChange={e => setGuides(e.target.checked)} />Alignment guides (preview only)</label>
            {crop.width < width - 1 && <p className="text-sm">This crop enlarges the photo. Check sharpness before printing.</p>}
          </>
        ) : (
          <div className="flex min-h-52 flex-col items-center justify-center gap-3">
            <div className="grid h-32 w-24 place-items-center rounded-xl border-2 border-dashed border-signal/40 bg-card text-signal"><ImagePlus size={32} /></div>
            <p className="text-sm">Use a clear, front-facing portrait.</p>
          </div>
        )}
        <Button disabled={!!busy} variant={source ? "outline" : "default"} onClick={() => picker.current?.click()}>
          {source ? "Change photo" : "Choose photo"}
        </Button>
        {busy && <p role="status" className="text-sm">{busy}</p>}
        {busy.startsWith("Removing") && <Button variant="outline" onClick={stop}>Cancel</Button>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
      <fieldset disabled={!!busy} className="min-w-0 space-y-4 p-5 text-sm">
        <label className="block font-medium">Photo size
          <select className={field} value={specIndex} onChange={e => {
            setSpecIndex(Number(e.target.value)); setPosition(centered); setMask(undefined);
          }}>
            {specs.map((item,i) => <option key={item.title} value={i}>{item.title}</option>)}
          </select>
        </label>
        <p className="text-muted-foreground">{spec.note} {spec.url && <a className="text-signal underline" href={spec.url} target="_blank" rel="noreferrer">Official requirements</a>}</p>
        {source && crop && <div className="space-y-2 border-y border-ink/10 py-3">
          <Slider label="Zoom" min={100} max={400} value={zoom} disabled={!!busy} onChange={zoom => setPosition({ ...position, zoom })} />
          {(["x","y"] as const).map(axis => (
            <Slider key={axis} label={axis === "x" ? "Horizontal position" : "Vertical position"}
              min={0} max={100} value={Math.round(position[axis])}
              disabled={!!busy || (axis === "x" ? source.width - crop.width : source.height - crop.height) < 0.01}
              onChange={value => setPosition({ ...position, [axis]: value })} />
          ))}
          <Button size="sm" variant="outline" onClick={() => setPosition(centered)}>Reset crop</Button>
        </div>}
        <div className="space-y-2">
          <p className="font-medium">Background</p>
          <p className="text-muted-foreground">Keep the original for passports. Edited photos may be rejected. Use replacement only where allowed.</p>
          {mask && <ColourField label="Replacement color" value={color} disabled={!!busy} onChange={setColor} />}
          <Button variant="outline" disabled={!source} onClick={() => mask ? setMask(undefined) : replaceBackground()}>
            {mask ? "Restore original background" : "Replace background"}
          </Button>
        </div>
        <Button className="w-full" disabled={!source} onClick={() => save(false)}>Download JPG · {width} × {height}</Button>
        {spec.mm ? <div className="space-y-3 border-t border-ink/10 pt-4">
          <label className="block font-medium">Print sheet
            <select className={field} value={paperIndex} onChange={e => setPaperIndex(Number(e.target.value))}>
              {papers.map((item,i) => <option key={item.title} value={i}>{item.title} · {sheetLayout(item, spec.mm!).length} copies</option>)}
            </select>
          </label>
          <Button className="w-full" variant="outline" disabled={!source} onClick={() => save(true)}><Printer />Download PDF sheet</Button>
          <p className="text-xs text-muted-foreground">Print at actual size (100%). Disable Fit to page.</p>
        </div> : <p className="text-xs text-muted-foreground">For print sheets, select a physical photo size above.</p>}
      </fieldset>
    </section>
  );
}

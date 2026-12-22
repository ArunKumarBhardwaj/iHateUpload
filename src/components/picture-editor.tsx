"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { takeHandoff } from "@/lib/handoff";
import { decodePicture } from "@/lib/image-tools/decode";
import { clampCanvasSize, currentCanvasLimits } from "@/lib/pdf-image";
import { downloadBlob } from "@/lib/utils";

type Point = [number, number];
type Action = { mode: "Outline" | "Erase" | "Restore"; points: Point[]; width: number };

function draw(ctx: CanvasRenderingContext2D, source: HTMLCanvasElement, action: Action, draft = false) {
  const { points, mode, width } = action;
  if (!points.length) return;
  ctx.save();
  if (mode === "Outline") {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points) ctx.lineTo(...point);
    if (draft) {
      ctx.lineWidth = Math.max(1, source.width / 300);
      ctx.strokeStyle = "#176aff";
      ctx.stroke();
      ctx.fillStyle = "#176aff35";
      ctx.fill();
      for (const point of points) {
        ctx.beginPath();
        ctx.arc(...point, ctx.lineWidth * 2, 0, Math.PI * 2);
        ctx.fillStyle = "#176aff";
        ctx.fill();
      }
    } else {
      ctx.globalCompositeOperation = "destination-in";
      ctx.fill();
    }
  } else {
    ctx.globalCompositeOperation = mode === "Erase" ? "destination-out" : "source-over";
    ctx.strokeStyle = mode === "Erase" ? "#000" : ctx.createPattern(source, "no-repeat")!;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.beginPath();
    ctx.arc(...points[0], width / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points) ctx.lineTo(...point);
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.lineWidth = width;
    ctx.stroke();
  }
  ctx.restore();
}

const row = "flex flex-wrap items-center gap-2";
function PictureEditor({ upscale }: { upscale: boolean }) {
  const [source, setSource] = useState<HTMLCanvasElement>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [factor, setFactor] = useState(2);
  const [smooth, setSmooth] = useState(true);
  const [mode, setMode] = useState<Action["mode"]>("Outline");
  const [size, setSize] = useState(5);
  const [history, setHistory] = useState<Action[]>([]);
  const [outline, setOutline] = useState<Point[]>([]);
  const brush = useRef<Action | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  async function open(file: File) {
    setBusy(true);
    setError("");
    try {
      const decoded = await decodePicture(file);
      if (decoded.width !== decoded.canvas.width || decoded.height !== decoded.canvas.height) {
        setError("This photo exceeds the canvas limit on your device. Resize it first.");
        return;
      }
      setMode("Outline");
      setAi(undefined);
      setSource(decoded.canvas);
      setHistory([]);
      setOutline([]);
    } catch {
      setError("Could not open this image. Try a PNG or JPEG.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const file = takeHandoff()?.files[0];
    if (file) queueMicrotask(() => void open(file));
  }, []);

  const [ai, setAi] = useState<HTMLCanvasElement>();
  const [status, setStatus] = useState("");
  const worker = useRef<Worker | null>(null);
  useEffect(() => () => worker.current?.terminate(), []);

  function stop() {
    worker.current?.terminate();
    worker.current = null;
    setStatus("");
  }

  function runAi() {
    if (!source) return;
    setError("");
    const input = document.createElement("canvas");
    input.width = upscale ? source.width : 320;
    input.height = upscale ? source.height : 320;
    const ctx = input.getContext("2d")!;
    ctx.drawImage(source, 0, 0, input.width, input.height);
    const image = ctx.getImageData(0, 0, input.width, input.height);
    const task = new Worker("/image-ai/ai.worker.js");
    worker.current = task;
    setStatus("Loading the model on this device…");
    task.onerror = () => { stop(); setError("Could not start the image model. Please reload and try again."); };
    task.onmessage = ({ data }) => {
      if (task !== worker.current) return;
      if (data.progress !== undefined) {
        setStatus("Enhancing image " + data.progress + "%");
        return;
      }
      stop();
      if (data.error) { setError(data.error); return; }
      input.width = data.image.width;
      input.height = data.image.height;
      ctx.putImageData(data.image, 0, 0);
      setAi(input);
      if (!upscale) setMode("Erase");
    };
    task.postMessage({ image, scale }, [image.data.buffer]);
  }

  const scale = upscale ? factor : 1;
  const width = (source?.width ?? 0) * scale;
  const height = (source?.height ?? 0) * scale;
  const tooLarge = clampCanvasSize(width, height, currentCanvasLimits()).scale < 1;

  useEffect(() => {
    const target = canvas.current;
    if (!target || !source || tooLarge) return;
    target.width = width;
    target.height = height;
    const ctx = target.getContext("2d")!;
    ctx.imageSmoothingEnabled = smooth;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(upscale && ai ? ai : source, 0, 0, width, height);
    if (ai && !upscale) {
      ctx.globalCompositeOperation = "destination-in";
      ctx.drawImage(ai, 0, 0, width, height);
      ctx.globalCompositeOperation = "source-over";
    }
    for (const action of history) draw(ctx, source, action);
    draw(ctx, source, { mode: "Outline", points: outline, width: 0 }, true);
  }, [source, ai, upscale, width, height, smooth, history, outline, tooLarge]);

  function point(event: PointerEvent<HTMLCanvasElement>): Point {
    const rect = event.currentTarget.getBoundingClientRect();
    return [(event.clientX - rect.left) * width / rect.width, (event.clientY - rect.top) * height / rect.height];
  }

  function start(event: PointerEvent<HTMLCanvasElement>) {
    if (status || upscale || !event.isPrimary || event.button !== 0) return;
    if (mode === "Outline") {
      setOutline([...outline, point(event)]);
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    brush.current = { mode, width: Math.min(width, height) * size / 100, points: [point(event)] };
    move(event);
  }

  function move(event: PointerEvent<HTMLCanvasElement>) {
    const action = brush.current;
    if (!action || !source || !event.isPrimary) return;
    action.points.push(point(event));
    draw(event.currentTarget.getContext("2d")!, source, { ...action, points: action.points.slice(-2) });
  }

  function finish(event: PointerEvent<HTMLCanvasElement>) {
    if (!brush.current || !event.isPrimary) return;
    setHistory([...history, brush.current]);
    brush.current = null;
  }

  return <section className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
    <div className={row}>
      <label className="cursor-pointer rounded-xl bg-primary px-4 py-2 font-medium text-primary-foreground focus-within:ring-2">
        {busy ? "Opening…" : source ? "Change image" : "Choose image"}
        <input type="file" className="sr-only" accept="image/*,.heic,.heif" disabled={busy || !!status}
          onChange={e => { const file = e.target.files?.[0]; if (file) queueMicrotask(() => void open(file)); e.target.value = ""; }} />
      </label>
      {source && <span className="text-sm text-muted-foreground">{source.width} × {source.height} px</span>}
    </div>
    {source && <>
      <div className={row} aria-live="polite">
        {status ? <><span>{status}</span><Button variant="outline" onClick={stop}>Cancel</Button></> :
          ai ? <Button variant="outline" onClick={() => setAi(undefined)}>Remove AI effect</Button> :
          upscale && (factor === 3 || source.width * source.height > 1000000 || Math.min(source.width, source.height) < 12 || tooLarge)
            ? <p className="text-sm">AI works at 2× or 4× on images up to 1 megapixel and at least 12 px per side, within your device limit.</p>
            : <>
              <Button onClick={runAi} disabled={!!outline.length}>{upscale ? "Enhance with AI" : "Remove background with AI"}</Button>
              <span className="text-sm text-muted-foreground">Runs locally · {upscale ? "3 MB" : "16 MB"} initial download</span>
            </>}
      </div>
      <fieldset disabled={!!status} className="min-w-0 space-y-4">
      {upscale ? <div className={row}>
        {[2, 3, 4].map(n => <Button key={n} aria-pressed={factor === n} variant={factor === n ? "default" : "outline"} onClick={() => { setAi(undefined); setFactor(n); }}>{n}×</Button>)}
        <select disabled={!!ai} className="rounded-lg border p-2" aria-label="Resampling" value={smooth ? "Smooth" : "Pixel art"} onChange={e => setSmooth(e.target.value === "Smooth")}>
          <option>Smooth</option><option>Pixel art</option>
        </select>
        <span className="text-sm">{width} × {height} px</span>
      </div> : <>
        <div className={row}>
          {(["Outline", "Erase", "Restore"] as const).map(item => <Button key={item} disabled={!!outline.length} variant={item === mode ? "default" : "outline"}
            aria-pressed={item === mode} onClick={() => setMode(item)}>{item}</Button>)}
          <Button variant="outline" disabled={!history.length && !outline.length}
            onClick={() => outline.length ? setOutline(outline.slice(0, -1)) : setHistory(history.slice(0, -1))}>Undo</Button>
          <Button variant="outline" onClick={() => { setHistory([]); setOutline([]); setAi(undefined); }}>Reset</Button>
        </div>
        {mode === "Outline" ? <div className={row}>
          <span className="text-sm">Tap around the part to keep. Add at least three points.</span>
          <Button disabled={outline.length < 3} onClick={() => {
            setHistory([...history, { mode, points: outline, width: 0 }]);
            setOutline([]);
            setMode("Erase");
          }}>Keep inside</Button>
        </div> : <label className={row}>Brush size <input type="range" min={1} max={30} value={size} onChange={e => setSize(Number(e.target.value))} /> {size}%</label>}
      </>}
      {tooLarge ? <p role="alert">This size exceeds the canvas limit on this device. Use a smaller scale or image.</p> :
        <div className="grid place-items-center overflow-hidden rounded-xl border" style={{ background: "repeating-conic-gradient(#e3e8ef 0 25%, white 0 50%) 0 0 / 24px 24px" }}>
          <canvas ref={canvas} aria-label="Image preview" className={upscale ? "max-h-[56vh] max-w-full" : "max-h-[56vh] max-w-full cursor-crosshair touch-none"}
            onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish} />
        </div>}
      <Button disabled={busy || tooLarge || !!outline.length} onClick={() => canvas.current?.toBlob(blob => {
        if (blob) downloadBlob(blob, upscale ? "upscaled.png" : "cutout.png");
        else setError("Could not save this image. Try a smaller one.");
      })}>Download PNG</Button>
      </fieldset>
    </>}
    {error && <p role="alert" className="text-destructive">{error}</p>}
  </section>;
}

export function BackgroundRemover() { return <PictureEditor upscale={false} />; }
export function ImageUpscaler() { return <PictureEditor upscale />; }

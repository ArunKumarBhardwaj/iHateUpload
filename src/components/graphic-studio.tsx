"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { takeHandoff } from "@/lib/handoff";
import { decodePicture } from "@/lib/image-tools/decode";
import { SOCIAL_SIZES, placeInFrame } from "@/lib/image-tools/layout";
import { downloadBlob } from "@/lib/utils";

const field = "grid min-w-0 gap-1.5 text-sm font-medium";
const input = "min-w-0 rounded-lg border bg-card p-2 text-base";
const themes = {
  Midnight: ["#101836", "#354ecb", "#ffffff"],
  Citrus: ["#ffd95c", "#ff9863", "#311824"],
  Lagoon: ["#03434f", "#068578", "#ffffff"],
};

type Photo = { name: string; canvas: HTMLCanvasElement };

function GraphicStudio({ collage }: { collage: boolean }) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [preset, setPreset] = useState(0);
  const [title, setTitle] = useState(collage ? "" : "Make it yours");
  const [theme, setTheme] = useState<keyof typeof themes>("Midnight");
  const [font, setFont] = useState("sans-serif");
  const [size, setSize] = useState(10);
  const [position, setPosition] = useState(72);
  const [columns, setColumns] = useState(2);
  const [gap, setGap] = useState(16);
  const [radius, setRadius] = useState(12);
  const [border, setBorder] = useState("#ffffff");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const target = useRef<HTMLCanvasElement>(null);
  const { width, height } = SOCIAL_SIZES[preset];

  async function add(files: File[]) {
    if (!files.length) return;
    if (files.length + (collage ? photos.length : 0) > 12) {
      setError("Choose up to 12 photos.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const next = [];
      for (const file of files) {
        const { canvas } = await decodePicture(file, collage ? 1600 : 2560);
        next.push({ name: file.name, canvas });
      }
      setPhotos(collage ? [...photos, ...next] : next.slice(0, 1));
    } catch {
      setError("Could not open a photo. Try JPEG or PNG.");
    } finally {
      setBusy(false);
    }
  }

  const openPending = useEffectEvent(add);
  useEffect(() => {
    const pending = takeHandoff();
    if (pending) queueMicrotask(() => void openPending(pending.files));
  }, []);

  useEffect(() => {
    const ctx = target.current!.getContext("2d")!;
    const [start, end, ink] = themes[theme];
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, start);
    gradient.addColorStop(1, end);
    ctx.fillStyle = collage ? border : gradient;
    ctx.fillRect(0, 0, width, height);
    const cols = collage ? Math.min(photos.length, columns) : 1;
    const rows = photos.length ? Math.ceil(photos.length / cols) : 1;
    const spacing = collage ? Math.min(gap, height / (rows * 2 + 2), width / (cols * 2 + 2)) : 0;
    photos.forEach(({ canvas }, i) => {
      const row = Math.floor(i / cols);
      const across = Math.min(cols, photos.length - row * cols);
      const w = (width - spacing * (across + 1)) / across;
      const h = (height - spacing * (rows + 1)) / rows;
      const frame = placeInFrame(canvas, { width: w, height: h }, "fill");
      ctx.save();
      ctx.translate(spacing + (i % cols) * (w + spacing), spacing + row * (h + spacing));
      ctx.beginPath();
      ctx.roundRect(0, 0, w, h, collage ? radius : 0);
      ctx.clip();
      ctx.drawImage(canvas, frame.x, frame.y, frame.width, frame.height);
      ctx.restore();
    });
    if (!collage && photos.length) {
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
      ctx.globalAlpha = 1;
    }
    ctx.save();
    const px = Math.min(width, height) * size / 100;
    ctx.font = "bold " + px + "px " + font;
    ctx.fillStyle = collage ? "#ffffff" : ink;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    if (collage) { ctx.shadowColor = "#000"; ctx.shadowBlur = px / 8; }
    const lines = title.split("\n");
    const lineHeight = Math.min(px * 1.15, height / lines.length);
    const block = (lines.length - 1) * lineHeight + px;
    const center = Math.max(block / 2, Math.min(height - block / 2, height * position / 100));
    lines.forEach((line, i) => ctx.fillText(line, width / 2, center + (i - (lines.length - 1) / 2) * lineHeight, width * 0.9));
    ctx.restore();
  }, [photos, width, height, title, theme, font, size, position, columns, gap, radius, border, collage]);

  function move(from: number, to: number) {
    const next = photos.slice();
    next.splice(to, 0, ...next.splice(from, 1));
    setPhotos(next);
  }

  return <div className="grid min-w-0 gap-5 rounded-2xl border bg-card p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
    <div className="relative grid min-h-48 min-w-0 place-items-center self-start overflow-hidden rounded-xl bg-secondary p-3 lg:sticky lg:top-20"
      onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (!busy) void add(Array.from(e.dataTransfer.files)); }}>
      <canvas ref={target} width={width} height={height} className="max-h-[55vh] max-w-full object-contain" aria-label="Design preview" />
      {collage && !photos.length && <span className="absolute rounded-lg bg-secondary p-4">Drop up to 12 pictures here</span>}
    </div>
    <fieldset disabled={busy} className="min-w-0 space-y-4">
      <label className={field}>Output size
        <select className={input} value={preset} onChange={e => setPreset(Number(e.target.value))}>
          {SOCIAL_SIZES.map((s, i) => <option key={s.id} value={i}>{s.title} · {s.width} × {s.height}</option>)}
        </select>
      </label>
      <label className="block cursor-pointer rounded-lg border border-dashed border-signal p-3 text-center text-sm font-medium text-signal-ink focus-within:ring-2">
        {busy ? "Opening…" : collage ? "Add pictures" : "Choose background photo"}
        <input className="sr-only" type="file" multiple={collage} accept="image/*" onChange={e => {
          void add(Array.from(e.target.files ?? [])); e.target.value = "";
        }} />
      </label>
      {error && <p role="alert">{error}</p>}
      {photos.map((photo, i) => <div key={i} className="flex items-center gap-1 text-xs" draggable
        onDragStart={e => e.dataTransfer.setData("text/plain", String(i))}
        onDragOver={e => e.preventDefault()} onDrop={e => {
          e.preventDefault();
          const value = e.dataTransfer.getData("text/plain");
          if (/^\d+$/.test(value) && Number(value) < photos.length) move(Number(value), i);
        }}>
        <span className="flex-1 truncate">{photo.name}</span>
        {collage && <>
          <Button size="icon" variant="outline" aria-label="Move earlier" disabled={!i} onClick={() => move(i, i - 1)}>↑</Button>
          <Button size="icon" variant="outline" aria-label="Move later" disabled={i === photos.length - 1} onClick={() => move(i, i + 1)}>↓</Button>
        </>}
        <Button size="icon" variant="ghost" aria-label="Remove picture" onClick={() => setPhotos(photos.filter(p => p !== photo))}>×</Button>
      </div>)}
      {collage ? <>
        <label className={field}>Columns ({columns})<input type="range" min="1" max="4" value={columns} onChange={e => setColumns(+e.target.value)} /></label>
        <label className={field}>Spacing<input type="range" min="0" max="60" value={gap} onChange={e => setGap(+e.target.value)} /></label>
        <label className={field}>Corner radius<input type="range" min="0" max="100" value={radius} onChange={e => setRadius(+e.target.value)} /></label>
        <label className="flex items-center justify-between text-sm">Border color<input type="color" value={border} onChange={e => setBorder(e.target.value)} /></label>
      </> : <div className="flex gap-2">{(Object.keys(themes) as Array<keyof typeof themes>).map(name =>
        <button key={name} className="flex-1 rounded-lg py-3 text-xs font-semibold aria-pressed:ring-2 aria-pressed:ring-signal aria-pressed:ring-offset-2"
          style={{ background: themes[name][0], color: themes[name][2] }} aria-pressed={theme === name} onClick={() => setTheme(name)}>{name}</button>)}</div>}
      <label className={field}>Headline<textarea rows={2} className={input} maxLength={200} value={title} onChange={e => setTitle(e.target.value.split("\n").slice(0, 5).join("\n"))} /></label>
      <label className={field}>Typeface<select className={input} value={font} onChange={e => setFont(e.target.value)}>
        <option value="sans-serif">Sans</option><option value="serif">Serif</option><option value="monospace">Mono</option>
      </select></label>
      <label className={field}>Text size<input type="range" min="3" max="18" value={size} onChange={e => setSize(+e.target.value)} /></label>
      <label className={field}>Vertical position<input type="range" min="0" max="100" value={position} onChange={e => setPosition(+e.target.value)} /></label>
      <Button className="w-full" size="lg" disabled={collage && photos.length < 2} onClick={() => target.current?.toBlob(blob => {
        if (blob) downloadBlob(blob, collage ? "collage.png" : "social.png");
      })}>Download PNG</Button>
    </fieldset>
  </div>;
}

export function SocialMaker() { return <GraphicStudio collage={false} />; }
export function CollageMaker() { return <GraphicStudio collage />; }

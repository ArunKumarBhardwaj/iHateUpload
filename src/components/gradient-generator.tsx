"use client";

import { useRef, useState, type PointerEvent } from "react";
import { ArrowRightLeft, Copy, Download, Plus, Shuffle, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/workbench/controls";
import { addStop, gradientCss, gradientPng, gradientSvg, type Gradient, type Stop } from "@/lib/gradient/gradient";
import { downloadBlob } from "@/lib/utils";

const presets = {
  Dusk: ["#4338CA", "#BF5AE0", "#FF9374"],
  Ocean: ["#092A70", "#007ED3", "#52F2DA"],
  Ember: ["#881337", "#FA4C21", "#FFDB70"],
  Mint: ["#075E54", "#27C79C", "#DAFFC6"],
  Slate: ["#111827", "#64748B", "#DCE6F2"],
  Aurora: ["#211454", "#6159FF", "#25DAB9", "#D5FF80"],
};

function fromColors(colors: string[]) {
  return colors.map((color, id) => ({ id, color, position: Math.round(100 * id / (colors.length - 1)) }));
}

function HexField({ color, label, change }: { color: string; label: string; change: (color: string) => void }) {
  const [draft, setDraft] = useState<string>();
  return <Input aria-label={label} className="h-10 px-1 font-mono uppercase sm:px-2.5" value={draft ?? color}
    maxLength={7} spellCheck={false} onBlur={() => setDraft(undefined)}
    onChange={e => {
      const value = e.target.value;
      setDraft(value);
      if (/^#?[a-f\d]{6}$/i.test(value)) change("#" + value.slice(-6).toUpperCase());
    }} />;
}

function positionAt(event: PointerEvent, bar: HTMLElement) {
  const { left, width } = bar.getBoundingClientRect();
  return Math.max(0, Math.min(100, Math.round(100 * (event.clientX - left) / width)));
}

export function GradientGenerator() {
  const [gradient, setGradient] = useState<Gradient>({
    type: "linear", angle: 135, x: 50, y: 50, stops: fromColors(presets.Dusk),
  });
  const [width, setWidth] = useState("1920");
  const [height, setHeight] = useState("1088");
  const [message, setMessage] = useState("");
  const dragging = useRef<number | null>(null);
  const [busy, setBusy] = useState(false);
  const { type, stops } = gradient;
  const css = gradientCss(gradient);
  const validSize = [width, height].every(v => Number.isInteger(+v) && +v >= 1 && +v <= 8192);

  function update(patch: Partial<Gradient>) {
    setGradient({ ...gradient, ...patch });
    setMessage("");
  }

  function edit(stop: Stop, patch: Partial<Stop>) {
    update({ stops: stops.map(s => s.id === stop.id ? { ...s, ...patch } : s)
      .sort((a, b) => a.position - b.position) });
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(`background: ${css};`);
      setMessage("CSS copied");
    } catch {
      setMessage("Select the CSS below to copy it manually.");
    }
  }

  async function save(format: "svg" | "png") {
    setBusy(true);
    setMessage("");
    try {
      const svg = new Blob([gradientSvg(gradient, +width, +height)], { type: "image/svg+xml" });
      downloadBlob(format === "png" ? await gradientPng(svg) : svg, "gradient." + format);
    } catch {
      setMessage("Export failed. Try a smaller size.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="float grid gap-7 rounded-[1.75rem] p-5 text-sm sm:p-8 lg:grid-cols-2 lg:gap-10">
      <div className="min-w-0 space-y-5">
        <div className="flex aspect-video items-center justify-center overflow-hidden rounded-2xl bg-surface">
          <div role="img" aria-label="Gradient preview" className="max-h-full max-w-full"
            style={{ background: css, aspectRatio: validSize ? width + "/" + height : "16/9",
              ...(validSize && +width / +height < 16 / 9 ? { height: "100%" } : { width: "100%" }) }} />
        </div>
        <div className="flex items-center justify-between">
          <h3 className="font-medium">Presets</h3>
          <Button variant="ghost" onClick={() => update({ stops: stops.map(s => ({
            ...s, color: "#" + Math.floor(Math.random() * 16777216).toString(16).padStart(6, "0").toUpperCase(),
          })) })}><Shuffle /> Randomize</Button>
        </div>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6 lg:grid-cols-3 xl:grid-cols-6">
          {Object.entries(presets).map(([name, colors]) => (
            <button key={name} className="cursor-pointer space-y-1 rounded-lg text-xs hover:underline"
              onClick={() => update({ stops: fromColors(colors) })}>
              <span className="block h-10 rounded-lg" style={{ background: `linear-gradient(120deg, ${colors.join(",")})` }} />
              <span>{name}</span>
            </button>
          ))}
        </div>
        <div className="flex gap-1 rounded-xl bg-surface p-1">
          {(["linear", "radial"] as const).map(value => (
            <Button key={value} className="h-10 flex-1 capitalize" variant={type === value ? "default" : "ghost"}
              aria-pressed={type === value} onClick={() => update({ type: value })}>{value}</Button>
          ))}
        </div>
        {type === "linear" ?
          <Slider label="Angle" disabled={false} min={0} max={360} unit="°" value={gradient.angle} onChange={angle => update({ angle })} /> :
          <div className="grid grid-cols-2 gap-5">
            <Slider label="Center X" disabled={false} min={0} max={100} value={gradient.x} onChange={x => update({ x })} />
            <Slider label="Center Y" disabled={false} min={0} max={100} value={gradient.y} onChange={y => update({ y })} />
          </div>}
      </div>
      <div className="min-w-0 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-medium">Color stops</h3>
          <Button variant="ghost" aria-label="Reverse colors" title="Reverse colors" className="ml-auto"
            onClick={() => update({ stops: stops.map(s => ({ ...s, position: 100 - s.position })).reverse() })}>
            <ArrowRightLeft />
          </Button>
          <Button variant="outline" onClick={() => update({ stops: addStop(stops) })}><Plus /> Add stop</Button>
        </div>
        <div className="mx-3 py-2">
          <div className="relative h-6 cursor-crosshair rounded-full"
            style={{ background: gradientCss({ ...gradient, type: "linear", angle: 90 }) }}
            onPointerDown={e => {
              if (e.button === 0) update({ stops: addStop(stops, positionAt(e, e.currentTarget)) });
            }}
            onPointerMove={e => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
              const stop = stops.find(s => s.id === dragging.current);
              if (stop) edit(stop, { position: positionAt(e, e.currentTarget) });
            }}
            onLostPointerCapture={() => { dragging.current = null; }}>
            {stops.map((s, i) => (
              <button key={s.id} role="slider" aria-label={`Stop ${i + 1} position`} aria-valuenow={s.position}
                aria-valuetext={s.position + "%"} title={s.position + "%"}
                style={{ left: s.position + "%", backgroundColor: s.color }}
                className="absolute top-1/2 size-7 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none rounded-full border-[3px] border-white shadow-md ring-1 ring-black/25 focus:z-10 active:cursor-grabbing"
                onPointerDown={e => {
                  e.stopPropagation();
                  if (e.button !== 0 || !e.isPrimary) return;
                  // The bar stays mounted when two handles cross and React reorders them.
                  dragging.current = s.id;
                  e.currentTarget.parentElement!.setPointerCapture(e.pointerId);
                }}
                onKeyDown={e => {
                  const positions: Record<string, number> = {
                    ArrowRight: s.position + 1, ArrowUp: s.position + 1, ArrowLeft: s.position - 1,
                    ArrowDown: s.position - 1, Home: 0, End: 100,
                  };
                  if (e.key in positions) {
                    e.preventDefault();
                    edit(s, { position: Math.min(100, Math.max(0, positions[e.key])) });
                  }
                }} />
            ))}
          </div>
        </div>
        <p className="text-xs text-muted-foreground">Drag a stop to move it. Tap the bar to add a color.</p>
        <div className="space-y-2">
          {stops.map((s, i) => (
            <div key={s.id} className="flex items-center gap-1 sm:gap-2">
              <input type="color" value={s.color} aria-label={`Stop ${i + 1} color`}
                className="size-10 shrink-0 cursor-pointer rounded-lg border border-ink/10 bg-transparent p-0.5 [&::-webkit-color-swatch]:rounded-md [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0"
                onChange={e => edit(s, { color: e.target.value.toUpperCase() })} />
              <HexField label={`Stop ${i + 1} hex`} color={s.color} change={color => edit(s, { color })} />
              <Input type="number" min={0} max={100} value={s.position} aria-label={`Stop ${i + 1} percent`}
                className="h-10 w-14 shrink-0 px-1 sm:w-[4.25rem] sm:px-2" onFocus={e => e.target.select()}
                onChange={e => edit(s, { position: Math.min(100, Math.max(0, Math.round(+e.target.value))) })} />
              <span>%</span>
              <Button variant="ghost" size="icon" aria-label={`Remove stop ${i + 1}`} disabled={stops.length <= 2}
                onClick={() => update({ stops: stops.filter(item => item.id !== s.id) })}><Trash2 /></Button>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between border-t border-ink/10 pt-4">
          <h3 className="font-medium">CSS</h3>
          <Button variant="outline" onClick={copy}><Copy /> Copy CSS</Button>
        </div>
        {message && <p role="status" className="text-muted-foreground">{message}</p>}
        <code className="block rounded-xl bg-surface p-3 text-xs leading-relaxed wrap-anywhere select-all">background: {css};</code>
        <div className="grid grid-cols-2 gap-3">
          <label>Width (px)<Input className="mt-2 h-10" type="number" min={1} max={8192} value={width} onChange={e => setWidth(e.target.value)} /></label>
          <label>Height (px)<Input className="mt-2 h-10" type="number" min={1} max={8192} value={height} onChange={e => setHeight(e.target.value)} /></label>
          {(["png", "svg"] as const).map(format => (
            <Button key={format} className="h-11" variant={format === "png" ? "default" : "outline"}
              disabled={!validSize || busy} onClick={() => save(format)}><Download /> {format.toUpperCase()}</Button>
          ))}
        </div>
        {!validSize && <p role="alert" className="text-destructive">Use whole numbers from 1 to 8192 pixels.</p>}
      </div>
    </div>
  );
}

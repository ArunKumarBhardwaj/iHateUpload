"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, ImagePlus, Trash2, Type } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Choice, ColourField, Slider } from "./controls";
import { decodePicture } from "@/lib/image-tools/decode";
import { drawLayers, type Layer, type Point, type Stroke } from "@/lib/image-tools/layers";

type Mode = Stroke | "Select";
const tools = ["Select", "Pen", "Arrow", "Box", "Highlight"] as const;
const origin = { x: 0.5, y: 0.5, hidden: false, opacity: 100 };

export function StudioLayers({ host, layers, onChange, disabled }: {
  host: RefObject<HTMLCanvasElement | null>;
  layers: Layer[];
  onChange: (layers: Layer[]) => void;
  disabled: boolean;
}) {
  const [mode, setMode] = useState<Mode>("Select");
  const [id, setId] = useState("");
  const [color, setColor] = useState("#e93445");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const selected = layers.find(layer => layer.id === id) ?? layers.at(-1);
  const index = selected ? layers.indexOf(selected) : -1;
  const locked = disabled || loading;

  function add(layer: Layer) {
    onChange([...layers, layer]);
    setMode("Select");
    setId(layer.id);
  }

  async function addImage(file: File) {
    setError("");
    setLoading(true);
    try {
      const { canvas } = await decodePicture(file, 2048);
      add({ ...origin, id: crypto.randomUUID(), kind: "Image", image: canvas, size: 40, color });
    } catch {
      setError("Could not open this image. Try PNG or JPG.");
    } finally {
      setLoading(false);
    }
  }

  function update(patch: Partial<Pick<Layer, "x" | "y" | "color" | "size" | "opacity" | "hidden">>) {
    onChange(layers.map(layer => layer === selected ? { ...layer, ...patch } : layer));
  }

  function reorder(offset: number) {
    const next = layers.slice();
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    onChange(next);
  }

  // Paint the draft over a snapshot. Only commit on release, so long strokes
  // never rerun the photo filters on every pointer move.
  useEffect(() => {
    const canvas = host.current;
    if (!canvas || locked) return;
    const ctx = canvas.getContext("2d")!;
    const snapshot = document.createElement("canvas");
    let points: Point[] = [];
    let pointer: number | undefined;
    const point = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const clamp = (value: number) => Math.max(0, Math.min(value, 1));
      return { x: clamp((e.clientX - rect.left) / rect.width), y: clamp((e.clientY - rect.top) / rect.height) };
    };
    if (mode === "Select") {
      // Test one layer at a time, front to back, so transparent pixels pass through.
      const select = (e: PointerEvent) => {
        const at = point(e);
        snapshot.width = canvas.width;
        snapshot.height = canvas.height;
        const test = snapshot.getContext("2d", { willReadFrequently: true })!;
        for (const layer of layers.slice().reverse()) {
          if (layer.hidden) continue;
          test.clearRect(0, 0, snapshot.width, snapshot.height);
          drawLayers(snapshot, [layer]);
          if (test.getImageData(at.x * canvas.width, at.y * canvas.height, 1, 1).data[3]) {
            setId(layer.id);
            break;
          }
        }
        snapshot.width = snapshot.height = 0;
      };
      canvas.addEventListener("pointerup", select);
      return () => canvas.removeEventListener("pointerup", select);
    }
    const stroke = (): Layer => ({
      ...origin, x: 0, y: 0, kind: mode, color, size: 9, points, id: "",
      opacity: mode === "Highlight" ? 40 : 100,
    });
    const restore = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(snapshot, 0, 0);
    };
    const start = (e: PointerEvent) => {
      if (pointer !== undefined || e.button !== 0) return;
      pointer = e.pointerId;
      canvas.setPointerCapture(pointer);
      snapshot.width = canvas.width;
      snapshot.height = canvas.height;
      snapshot.getContext("2d")!.drawImage(canvas, 0, 0);
      points = [point(e)];
    };
    const move = (e: PointerEvent) => {
      if (pointer !== e.pointerId) return;
      if (mode === "Pen") points.push(point(e));
      else points[1] = point(e);
      restore();
      drawLayers(canvas, [stroke()]);
    };
    const finish = (e: PointerEvent) => {
      if (pointer !== e.pointerId) return;
      if (e.type === "pointerup") {
        move(e);
        const layer = { ...stroke(), id: crypto.randomUUID() };
        onChange([...layers, layer]);
        setId(layer.id);
      } else restore();
      pointer = undefined;
    };
    canvas.classList.add("cursor-crosshair", "touch-none");
    canvas.addEventListener("pointerdown", start);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", finish);
    canvas.addEventListener("pointercancel", finish);
    return () => {
      if (pointer !== undefined) restore();
      snapshot.width = snapshot.height = 0;
      canvas.classList.remove("cursor-crosshair", "touch-none");
      canvas.removeEventListener("pointerdown", start);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", finish);
      canvas.removeEventListener("pointercancel", finish);
    };
  }, [host, layers, mode, color, locked, onChange]);

  return (
    <fieldset disabled={locked} className="min-w-0 space-y-4 rounded-2xl bg-card p-4">
      <Choice<Mode> label="Draw on the preview" disabled={locked} value={mode}
        items={tools.map(tool => [tool, tool])} onPick={setMode} />
      <div className="flex flex-wrap items-center gap-2">
        <ColourField label="Ink" value={color} disabled={locked} onChange={setColor} />
        <Button type="button" variant="outline" onClick={() => add({
          ...origin, kind: "Text", id: crypto.randomUUID(), text: "Your text", size: 8, color,
        })}><Type />Add text</Button>
        <Button type="button" variant="outline" onClick={() => picker.current?.click()}>
          <ImagePlus />{loading ? "Opening…" : "Add image"}
        </Button>
        <input ref={picker} hidden aria-label="Image layer" type="file" accept="image/png,image/jpeg,image/webp"
          onChange={e => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void addImage(file);
          }} />
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {selected && (
        <div className="space-y-3 border-t border-ink/10 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Active layer" value={selected.id} className="h-10 min-w-0 flex-1 rounded-lg border px-2 text-sm"
              onChange={e => { setId(e.target.value); setMode("Select"); }}>
              {layers.map((layer, i) => (
                <option key={layer.id} value={layer.id}>{i + 1}. {layer.kind}{layer.hidden ? " (hidden)" : ""}</option>
              )).reverse()}
            </select>
            <Button type="button" size="icon" variant="outline" aria-label="Bring forward" disabled={index === layers.length - 1} onClick={() => reorder(1)}><ArrowUp /></Button>
            <Button type="button" size="icon" variant="outline" aria-label="Send backward" disabled={index === 0} onClick={() => reorder(-1)}><ArrowDown /></Button>
            <Button type="button" size="icon" variant="outline" aria-label={selected.hidden ? "Show layer" : "Hide layer"} onClick={() => update({ hidden: !selected.hidden })}>{selected.hidden ? <EyeOff /> : <Eye />}</Button>
            <Button type="button" size="icon" variant="outline" aria-label="Delete layer" onClick={() => onChange(layers.filter(l => l !== selected))}><Trash2 /></Button>
          </div>
          {selected.kind === "Text" && (
            <Input aria-label="Layer text" value={selected.text} maxLength={160}
              onChange={e => onChange(layers.map(l => l === selected ? { ...selected, text: e.target.value } : l))} />
          )}
          {selected.kind !== "Image" && <ColourField label="Layer color" value={selected.color} disabled={locked} onChange={color => update({ color })} />}
          <div className="grid grid-cols-2 gap-3">
            {(["x", "y"] as const).map(axis => (
              <Slider key={axis} label={axis === "x" ? "Horizontal" : "Vertical"} value={Math.round(selected[axis] * 100)}
                min={"points" in selected ? -100 : 0} max={100} disabled={locked} onChange={v => update({ [axis]: v / 100 })} />
            ))}
            {selected.kind !== "Highlight" && (
              <Slider label={"points" in selected ? "Stroke width" : "Size"} min={1} max={selected.kind === "Image" ? 100 : 40}
                unit={"points" in selected ? "" : "%"} value={selected.size} disabled={locked} onChange={size => update({ size })} />
            )}
            <Slider label="Layer opacity" min={1} max={100} value={selected.opacity} disabled={locked} onChange={opacity => update({ opacity })} />
          </div>
        </div>
      )}
    </fieldset>
  );
}

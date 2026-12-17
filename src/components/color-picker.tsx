"use client";

import { useState } from "react";
import { formatHex, formatHex8, formatHsl, formatRgb, hsl, hsv, type Hsl } from "culori";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/workbench/controls";

function hex(color: Hsl) {
  return ((color.alpha ?? 1) < 1 ? formatHex8(color) : formatHex(color)).toUpperCase();
}

export function ColorPicker() {
  const [color, setColor] = useState<Hsl>({ mode: "hsl", h: 218, s: 0.88, l: 0.54 });
  const [input, setInput] = useState(hex(color));
  const [message, setMessage] = useState("");
  const [invalid, setInvalid] = useState(false);
  function change(next: Hsl, value = hex(next)) {
    setColor(next);
    setInput(value);
    setInvalid(false);
    setMessage("");
  }
  function enter(value: string) {
    const parsed = hsl(value.trim());
    if (parsed) change(parsed, value);
    else {
      setInput(value);
      setInvalid(true);
      setMessage("");
    }
  }
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setMessage("Copied " + value);
    } catch {
      setMessage("Select the value to copy it manually.");
    }
  }

  const v = hsv(color);
  const formats = {
    HEX: hex(color),
    RGB: formatRgb(color),
    HSL: formatHsl(color),
    HSV: [Math.round(v.h ?? 0) + "°", Math.round(v.s * 100) + "%", Math.round(v.v * 100) + "%"].join(", "),
  };

  return (
    <div className="float grid gap-8 rounded-[1.75rem] p-5 sm:p-8 lg:grid-cols-2">
      <div className="min-w-0 space-y-5">
        <div className="overflow-hidden rounded-2xl" style={{ background: "repeating-conic-gradient(#e7e7e4 0% 25%, white 0% 50%) 0 0 / 24px 24px" }}>
          <div className="h-40 sm:h-52" style={{ background: formats.HEX }} />
        </div>
        <label className="block text-sm font-medium">Enter a HEX, RGB or HSL color
          <Input className="mt-2 h-11 font-mono" value={input} aria-invalid={invalid} maxLength={120}
            onChange={e => enter(e.target.value)} />
        </label>
        {invalid && <p role="alert" className="text-sm text-destructive">Enter a valid color, such as #2864CC.</p>}
        <label className="flex items-center gap-3 text-sm font-medium">
          <input type="color" className="h-10 w-14 cursor-pointer" value={formatHex(color)}
            onChange={e => change({ ...hsl(e.target.value)!, alpha: color.alpha })} />
          Pick a color
        </label>
        <div>
          <p className="mb-2 text-sm font-medium">Tints and shades</p>
          <div className="flex h-12 overflow-hidden rounded-xl border border-ink/10">
            {[95, 85, 75, 65, 55, 45, 35, 25, 15, 5].map(lightness => {
              const next = { ...color, l: lightness / 100 };
              return <button key={lightness} type="button" className="flex-1 cursor-pointer focus-visible:ring-2 focus-visible:ring-inset"
                aria-label={"Use " + hex(next)} title={hex(next)} style={{ backgroundColor: hex(next) }} onClick={() => change(next)} />;
            })}
          </div>
        </div>
      </div>
      <div className="min-w-0 space-y-4">
        {([["h", "Hue"], ["s", "Saturation"], ["l", "Lightness"], ["alpha", "Opacity"]] as const).map(([key, label]) => {
          const factor = key === "h" ? 1 : 100;
          return <Slider key={key} label={label} disabled={false} min={0} max={key === "h" ? 360 : 100}
            unit={key === "h" ? "°" : "%"} value={Math.round((color[key] ?? (key === "alpha" ? 1 : 0)) * factor)}
            onChange={value => change({ ...color, [key]: value / factor })} />;
        })}
        <dl className="divide-y divide-ink/10 rounded-xl bg-surface px-3">
          {Object.entries(formats).map(([label, value]) => (
            <div key={label} className="flex items-center gap-3 py-2 text-sm">
              <dt className="w-9 font-medium">{label}</dt>
              <dd className="min-w-0 flex-1 font-mono wrap-anywhere select-all">{value}</dd>
              <Button variant="ghost" size="icon" disabled={invalid} aria-label={"Copy " + label} onClick={() => copy(value)}>
                <Copy />
              </Button>
            </div>
          ))}
        </dl>
        <p role="status" className="text-sm wrap-anywhere text-muted-foreground">{message}</p>
      </div>
    </div>
  );
}

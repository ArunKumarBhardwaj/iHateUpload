"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { downloadBlob } from "@/lib/utils";
import { decodeImage } from "@/lib/base64-image/decode";

const panel = "space-y-5 rounded-2xl border bg-card p-5";
const row = "flex flex-wrap items-center gap-3";
const formats = ["CODE128", "EAN13", "EAN8", "UPC", "CODE39", "ITF14"];

export function BarcodeGenerator() {
  const [format, setFormat] = useState(formats[0]);
  const [value, setValue] = useState("123456789012");
  const [label, setLabel] = useState(true);
  const [error, setError] = useState("");
  const [svg, setSvg] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let cancelled = false;
    import("jsbarcode").then(({ default: barcode }) => {
      if (!canvas.current || cancelled) return;
      const options = { format, width: 3, height: 160, margin: 36, displayValue: label, fontSize: 28 };
      const vector = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      if (!value.trim() || !/^[ -~]+$/.test(value)) throw Error();
      barcode(canvas.current, value, options);
      barcode(vector, value, options);
      setSvg(new XMLSerializer().serializeToString(vector));
      setError("");
    }).catch(() => {
      if (!cancelled) setError("Check the characters, length and check digit for " + format + ".");
    });
    return () => { cancelled = true; };
  }, [format, value, label]);

  return <section className={panel}>
    <div className={row}>
      <label className="grid gap-2">Barcode type
        <select className="h-10 rounded-lg border bg-card px-3" value={format}
          onChange={event => { setSvg(""); setFormat(event.target.value); }}>
          {formats.map(name => <option key={name}>{name}</option>)}
        </select>
      </label>
      <label className="grid min-w-44 flex-1 gap-2">Value
        <Input value={value} maxLength={80} onChange={e => { setSvg(""); setValue(e.target.value); }} />
      </label>
    </div>
    <label className={row}><input type="checkbox" checked={label} onChange={e => { setSvg(""); setLabel(e.target.checked); }} /> Show text below bars</label>
    <div className="grid min-h-52 place-items-center overflow-auto rounded-xl border bg-white p-2">
      <canvas ref={canvas} aria-label="Barcode preview" className="max-w-full" hidden={!svg} />
      {error && <p role="alert" className="text-destructive">{error}</p>}
    </div>
    <div className={row}>
      <Button disabled={!svg} onClick={() => canvas.current?.toBlob(blob => blob && downloadBlob(blob, "barcode.png"))}>Download PNG</Button>
      <Button variant="outline" disabled={!svg} onClick={() => downloadBlob(new Blob([svg], { type: "image/svg+xml" }), "barcode.svg")}>Download SVG</Button>
    </div>
  </section>;
}

export function Base64Image() {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ReturnType<typeof decodeImage>>();
  const canvas = useRef<HTMLCanvasElement>(null);

  async function preview() {
    setBusy(true);
    setError("");
    setResult(undefined);
    let url = "";
    try {
      const image = decodeImage(text);
      const decoded = new Image();
      url = URL.createObjectURL(image.blob);
      decoded.src = url;
      await decoded.decode();
      const target = canvas.current;
      if (!target) return;
      const scale = Math.min(1, 1200 / Math.max(decoded.width, decoded.height));
      target.width = Math.max(1, Math.round(decoded.width * scale));
      target.height = Math.max(1, Math.round(decoded.height * scale));
      target.getContext("2d")!.drawImage(decoded, 0, 0, target.width, target.height);
      setResult(image);
    } catch (e) {
      setError(e instanceof DOMException ? "The image is damaged or unsupported." : e instanceof Error ? e.message : "Could not read image.");
    } finally {
      if (url) URL.revokeObjectURL(url);
      setBusy(false);
    }
  }

  return <section className={panel}>
    <label className="grid gap-2">Base64 or image data URI
      <textarea className="h-40 rounded-xl border p-3 font-mono text-sm" spellCheck={false} autoCapitalize="off"
        disabled={busy} placeholder="data:image/png;base64,…" value={text}
        onChange={e => { setText(e.target.value); setResult(undefined); setError(""); }} />
    </label>
    <div className={row}>
      <Button disabled={busy || !text.trim()} onClick={preview}>Preview image</Button>
      <Button disabled={busy} variant="outline" onClick={() => { setText(""); setResult(undefined); setError(""); }}>Clear</Button>
    </div>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    <canvas ref={canvas} hidden={!result} className="mx-auto max-h-96 max-w-full object-contain" aria-label="Decoded image" />
    {result && <Button onClick={() => downloadBlob(result.blob, "image." + result.ext)}>Download {result.ext.toUpperCase()}</Button>}
  </section>;
}

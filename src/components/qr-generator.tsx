"use client";

import { useEffect, useRef, useState } from "react";
import { Download, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CheckRow, Choice, ColourField } from "@/components/workbench/controls";
import { linkContent, qrContrast, wifiCode } from "@/lib/generators";
import { downloadBlob } from "@/lib/utils";

type Mode = "link" | "text" | "wifi";
type Level = "L" | "M" | "Q" | "H";

export function QrGenerator() {
  const [mode, setMode] = useState<Mode>("link");
  const [link, setLink] = useState("");
  const [text, setText] = useState("");
  const [network, setNetwork] = useState("");
  const [password, setPassword] = useState("");
  const [open, setOpen] = useState(false);
  const [level, setLevel] = useState<Level>("M");
  const [dark, setDark] = useState("#10203a");
  const [light, setLight] = useState("#ffffff");
  const [rendered, setRendered] = useState<{ key: string; svg: string }>();
  const [error, setError] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const content = mode === "link" ? linkContent(link) : mode === "text" ? text
    : network && (open || password) ? wifiCode(network, password, open) : "";
  const contrast = qrContrast(dark, light);
  const key = JSON.stringify([content, level, dark, light]);
  const ready = rendered?.key === key && contrast >= 4.5;

  useEffect(() => {
    if (!content || contrast < 4.5) return;
    let live = true;
    const timer = setTimeout(async () => {
      try {
        const { default: qr } = await import("qrcode");
        const options = { errorCorrectionLevel: level, color: { dark, light }, margin: 4, width: 1024 };
        const svg = await qr.toString(content, { ...options, type: "svg" });
        if (!live || !canvas.current) return;
        await qr.toCanvas(canvas.current, content, options);
        if (live) setRendered({ key, svg });
      } catch {
        if (live) setError(key);
      }
    }, 100);
    return () => { live = false; clearTimeout(timer); };
  }, [content, contrast, dark, key, level, light]);

  const hint = !content
    ? mode === "wifi" ? "Enter your Wi-Fi details." : mode === "text" ? "Enter text to preview your code." : "Enter a valid web address."
    : contrast < 4.5 ? "Choose darker ink or a lighter background for a readable code."
    : error === key ? "Unable to draw a code. Try shorter content or lower error correction."
    : "Drawing your code…";

  return (
    <div className="float grid gap-6 rounded-[1.75rem] p-5 sm:p-8 lg:grid-cols-2 lg:gap-10">
      <div className="min-w-0 space-y-5">
        <Choice<Mode> label="Content" value={mode} items={[["link", "Link"], ["text", "Text"], ["wifi", "Wi-Fi"]]}
          disabled={false} onPick={setMode} />
        {mode === "link" ? (
          <label className="block text-sm font-medium">Web address
            <Input className="mt-2 h-11" type="url" placeholder="https://example.com" value={link} maxLength={3000}
              onChange={e => setLink(e.target.value)} />
          </label>
        ) : mode === "text" ? (
          <label className="block text-sm font-medium">Your text
            <textarea className="mt-2 block min-h-28 w-full rounded-xl border border-input p-3" value={text}
              maxLength={4000} onChange={e => setText(e.target.value)} />
          </label>
        ) : (
          <div className="space-y-4">
            <label className="block text-sm font-medium">Network name
              <Input className="mt-2 h-11" autoComplete="off" value={network} maxLength={128}
                onChange={e => setNetwork(e.target.value)} />
            </label>
            {!open && <label className="block text-sm font-medium">Wi-Fi password
              <Input className="mt-2 h-11" type="password" autoComplete="new-password" value={password} maxLength={256}
                onChange={e => setPassword(e.target.value)} />
            </label>}
            <CheckRow label="Open network" checked={open} disabled={false} onChange={setOpen} />
            {!open && <p className="text-sm text-muted-foreground">For WPA/WPA2 networks. Anyone who scans the code can read the password.</p>}
          </div>
        )}
        <div className="flex flex-wrap gap-5">
          <ColourField label="Ink" value={dark} disabled={false} onChange={setDark} />
          <ColourField label="Background" value={light} disabled={false} onChange={setLight} />
        </div>
        <Choice<Level> label="Error correction" value={level} disabled={false} onPick={setLevel}
          items={[["L", "Low"], ["M", "Medium"], ["Q", "Quartile"], ["H", "High"]]} />
        <p className="text-sm text-muted-foreground">Higher correction helps a damaged print scan, but makes the pattern denser.</p>
      </div>
      <div className="flex min-w-0 flex-col items-center justify-center gap-5 rounded-2xl bg-surface p-4 sm:p-6">
        <div className="flex aspect-square w-full max-w-72 items-center justify-center overflow-hidden rounded-xl bg-white shadow-sm">
          <canvas ref={canvas} aria-label="QR code preview" role="img" className={ready ? "w-full" : "hidden"} />
          {!ready && <div role="status" className="space-y-3 px-5 text-center text-sm text-muted-foreground">
            <QrCode className="mx-auto size-12 opacity-40" />{hint}
          </div>}
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Button className="glossy h-11 rounded-full" disabled={!ready} onClick={() => canvas.current?.toBlob(blob => {
            if (blob) downloadBlob(blob, "qr-code.png");
          })}><Download />Save PNG</Button>
          <Button className="h-11 rounded-full" variant="outline" disabled={!ready} onClick={() => {
            if (rendered) downloadBlob(new Blob([rendered.svg], { type: "image/svg+xml" }), "qr-code.svg");
          }}><Download />Save SVG</Button>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";

import { StudioLayers } from "./studio-layers";
import type { FileItem } from "@/lib/job";
import { decodePicture } from "@/lib/image-tools/decode";
import {
  cutBackground,
  editPhoto,
  frameScreenshot,
  fitToSocial,
  freeCanvas,
  joinPictures,
  newCanvas,
  roundCorners,
  stampText,
} from "@/lib/image-tools/effects";
import { SOCIAL_SIZES, placeInFrame, planTiles } from "@/lib/image-tools/layout";
import type { ImageToolOptions } from "@/lib/image-tools/settings";

/** Big enough to judge, small enough to redraw while a slider moves. */
const EDGE = 1000;
/** A join or GIF preview holds every picture at once, so it stops counting here. */
const MAX_SOURCES = 24;

export type PreviewedOptions = Extract<
  ImageToolOptions,
  {
    kind:
      | "image-watermark"
      | "image-cutout"
      | "photo-editor"
      | "screenshot-studio"
      | "image-round"
      | "social"
      | "image-split"
      | "image-join"
      | "gif";
  }
>;

export function hasImagePreview(options: { kind: string }): options is PreviewedOptions {
  return ["photo-editor", "screenshot-studio", "image-watermark", "image-cutout", "image-round", "social", "image-split", "image-join", "gif"].includes(
    options.kind,
  );
}

type Sources = { key: string; canvases: HTMLCanvasElement[]; scale: number };

/** All pictures shrunk by one factor, so their sizes keep their proportions. */
async function loadSources(files: FileItem[], key: string): Promise<Sources> {
  const decoded = [];
  for (const item of files) decoded.push(await decodePicture(item.file, EDGE));
  const largest = Math.max(...decoded.map((d) => Math.max(d.width, d.height)));
  const scale = Math.min(1, EDGE / largest);
  const canvases = decoded.map((d) => {
    const { canvas, ctx } = newCanvas(d.width * scale, d.height * scale);
    ctx.drawImage(d.canvas, 0, 0, canvas.width, canvas.height);
    freeCanvas(d.canvas);
    return canvas;
  });
  return { key, canvases, scale };
}

function drawTiles(source: HTMLCanvasElement, rows: number, cols: number) {
  const { canvas, ctx } = newCanvas(source.width, source.height);
  ctx.drawImage(source, 0, 0);
  const line = Math.max(2, Math.round(Math.max(source.width, source.height) / 300));
  for (const tile of planTiles(source.width, source.height, rows, cols)) {
    ctx.fillStyle = "#ffffff";
    if (tile.col > 0) ctx.fillRect(tile.x - line / 2, tile.y, line, tile.height);
    if (tile.row > 0) ctx.fillRect(tile.x, tile.y - line / 2, tile.width, line);
  }
  return canvas;
}

function drawFrame(sources: HTMLCanvasElement[], at: number, o: Extract<PreviewedOptions, { kind: "gif" }>) {
  const first = sources[0];
  const { canvas, ctx } = newCanvas(o.width, (o.width * first.height) / first.width);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const source = sources[at % sources.length];
  const place = placeInFrame(source, canvas, o.fit);
  ctx.drawImage(source, place.x, place.y, place.width, place.height);
  return canvas;
}

function render(o: PreviewedOptions, sources: Sources, frame: number): HTMLCanvasElement | null {
  const first = sources.canvases[0];
  switch (o.kind) {
    case "image-watermark":
      return stampText(first, o);
    case "image-cutout":
      return cutBackground(first, o);
    case "photo-editor":
      return editPhoto(first, o);
    case "screenshot-studio":
      return frameScreenshot(first, o);
    case "image-round":
      return roundCorners(first, o);
    case "social": {
      const size = SOCIAL_SIZES.find((s) => s.id === o.size) ?? SOCIAL_SIZES[0];
      return fitToSocial(first, o, Math.min(1, EDGE / Math.max(size.width, size.height)));
    }
    case "image-split":
      return drawTiles(first, o.rows, o.cols);
    case "image-join":
      return joinPictures(sources.canvases, o, sources.scale).canvas;
    case "gif":
      return drawFrame(sources.canvases, frame, o);
  }
}

/** Shows the result before anything is saved, drawn by the same code that saves it. */
export function ImageEffectPreview({ files, options, onOptions, disabled }: {
  files: FileItem[];
  options: PreviewedOptions;
  onOptions: (next: PreviewedOptions) => void;
  disabled: boolean;
}) {
  const studio = options.kind === "photo-editor" || options.kind === "screenshot-studio";
  const together = options.kind === "image-join" || options.kind === "gif";
  const shown = together ? files.slice(0, MAX_SOURCES) : files.slice(0, 1);
  const key = shown.map((f) => f.id).join("|");
  const [sources, setSources] = useState<Sources | null>(null);
  const [failedKey, setFailedKey] = useState("");
  const [empty, setEmpty] = useState(false);
  const [frame, setFrame] = useState(0);
  const host = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let live = true;
    loadSources(shown, key).then(
      (next) => (live ? setSources(next) : next.canvases.forEach(freeCanvas)),
      () => live && setFailedKey(key),
    );
    return () => {
      live = false;
    };
    // `key` names the files; the array itself is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => () => sources?.canvases.forEach(freeCanvas), [sources]);

  const ready = sources?.key === key ? sources : null;
  const delay = options.kind === "gif" && ready && ready.canvases.length > 1 ? options.delayMs : 0;
  useEffect(() => {
    if (!delay || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setFrame((f) => f + 1), delay);
    return () => clearInterval(timer);
  }, [delay]);

  useEffect(() => {
    if (!ready) return;
    const request = requestAnimationFrame(() => {
      const target = host.current;
      const drawn = render(options, ready, frame);
      setEmpty(drawn === null);
      if (!target || !drawn) return;
      target.width = drawn.width;
      target.height = drawn.height;
      target.getContext("2d")?.drawImage(drawn, 0, 0);
      freeCanvas(drawn);
    });
    return () => cancelAnimationFrame(request);
  }, [ready, options, frame]);

  if (files.length === 0) return null;
  if (failedKey === key) {
    return <p className="text-sm text-destructive">This browser cannot show one of these pictures.</p>;
  }
  return (
    <>
    <figure className={studio ? "space-y-2 max-lg:sticky max-lg:top-16 max-lg:z-10 max-lg:bg-card max-lg:py-2" : "space-y-2"}>
      <figcaption className="text-sm font-medium text-ink">
        Preview
        {!together && files.length > 1 ? (
          <span className="font-normal text-muted-foreground"> of the first picture. The same settings apply to all {files.length}.</span>
        ) : files.length > shown.length ? (
          <span className="font-normal text-muted-foreground"> of the first {MAX_SOURCES} pictures. All {files.length} are used.</span>
        ) : null}
      </figcaption>
      <div className={`relative flex items-center justify-center overflow-hidden rounded-xl border border-ink/10 bg-card p-3 ${studio ? "lg:min-h-40" : "min-h-40"}`}>
        {ready && !empty ? null : (
          <p className="absolute inset-x-4 text-center text-sm text-muted-foreground">
            {empty ? "Nothing is left. Lower the tolerance." : "Drawing the preview…"}
          </p>
        )}
        <canvas
          ref={host}
          role="img"
          aria-label="Preview of the result"
          className={`max-w-full ${studio ? "max-h-[24dvh] lg:max-h-[34rem]" : "max-h-[34rem]"} ${ready && !empty ? "" : "invisible"}`}
          style={{
            // Grey squares stand for see-through, as image editors draw it.
            background: "repeating-conic-gradient(#e7e7e4 0% 25%, #ffffff 0% 50%) 0 0 / 20px 20px",
          }}
        />
      </div>
    </figure>
    {studio && ready && (
      <StudioLayers host={host} layers={options.layers} disabled={disabled}
        onChange={layers => onOptions({ ...options, layers })} />
    )}
    </>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { decodePicture } from "@/lib/image-tools/decode";
import { freeCanvas, hideAreas } from "@/lib/image-tools/effects";
import { MIN_HIDE_BOX, type ImageToolOptions } from "@/lib/image-tools/settings";
import type { RatioBox } from "@/lib/tool-options";
import { cn } from "@/lib/utils";

type Options = Extract<ImageToolOptions, { kind: "image-redact" }>;
type Drag = { mode: "draw" | "move" | "size"; index: number; x: number; y: number; box: RatioBox };

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
const STEP = 0.01;

/** Draw boxes on the picture. What you see under each box is what gets saved. */
export function ImageRedactCanvas({
  file,
  options,
  onOptions,
  disabled,
}: {
  file: File;
  options: Options;
  onOptions: (next: Options) => void;
  disabled: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLCanvasElement>(null);
  const drag = useRef<Drag | null>(null);
  const [source, setSource] = useState<{ file: File; canvas: HTMLCanvasElement } | null>(null);
  const [failed, setFailed] = useState<File | null>(null);
  const { boxes } = options;

  useEffect(() => {
    let live = true;
    decodePicture(file, 1600).then(
      ({ canvas }) => (live ? setSource({ file, canvas }) : freeCanvas(canvas)),
      () => live && setFailed(file),
    );
    return () => {
      live = false;
    };
  }, [file]);

  useEffect(() => () => {
    if (source) freeCanvas(source.canvas);
  }, [source]);

  const ready = source?.file === file ? source.canvas : null;
  useEffect(() => {
    if (!ready) return;
    const request = requestAnimationFrame(() => {
      const target = view.current;
      if (!target) return;
      const drawn = hideAreas(ready, options);
      target.width = drawn.width;
      target.height = drawn.height;
      target.getContext("2d")?.drawImage(drawn, 0, 0);
      freeCanvas(drawn);
    });
    return () => cancelAnimationFrame(request);
  }, [ready, options]);

  const setBox = (index: number, box: RatioBox) =>
    onOptions({ ...options, boxes: boxes.map((b, i) => (i === index ? box : b)) });
  const remove = (index: number) =>
    onOptions({ ...options, boxes: boxes.filter((_, i) => i !== index) });

  const point = (event: React.PointerEvent) => {
    const rect = host.current!.getBoundingClientRect();
    return {
      x: clamp((event.clientX - rect.left) / rect.width, 0, 1),
      y: clamp((event.clientY - rect.top) / rect.height, 0, 1),
    };
  };

  const begin = (event: React.PointerEvent, mode: Drag["mode"], index: number) => {
    if (disabled || event.button !== 0) return;
    event.stopPropagation();
    host.current!.setPointerCapture(event.pointerId);
    const at = point(event);
    if (mode === "draw") {
      const box = { ...at, w: 0, h: 0 };
      drag.current = { mode, index: boxes.length, ...at, box };
      onOptions({ ...options, boxes: [...boxes, box] });
      return;
    }
    drag.current = { mode, index, ...at, box: boxes[index] };
  };

  const move = (event: React.PointerEvent) => {
    const active = drag.current;
    if (!active || !boxes[active.index]) return;
    const at = point(event);
    const { box } = active;
    if (active.mode === "draw") {
      setBox(active.index, {
        x: Math.min(active.x, at.x),
        y: Math.min(active.y, at.y),
        w: Math.abs(at.x - active.x),
        h: Math.abs(at.y - active.y),
      });
    } else if (active.mode === "move") {
      setBox(active.index, {
        ...box,
        x: clamp(box.x + at.x - active.x, 0, 1 - box.w),
        y: clamp(box.y + at.y - active.y, 0, 1 - box.h),
      });
    } else {
      setBox(active.index, {
        ...box,
        w: clamp(box.w + at.x - active.x, MIN_HIDE_BOX, 1 - box.x),
        h: clamp(box.h + at.y - active.y, MIN_HIDE_BOX, 1 - box.y),
      });
    }
  };

  const end = () => {
    const active = drag.current;
    drag.current = null;
    if (active?.mode !== "draw") return;
    const drawn = boxes[active.index];
    // A tap without a drag leaves a speck; drop it.
    if (drawn && (drawn.w < MIN_HIDE_BOX || drawn.h < MIN_HIDE_BOX)) remove(active.index);
  };

  const onKey = (event: React.KeyboardEvent, index: number) => {
    const box = boxes[index];
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      remove(index);
      return;
    }
    const dx = event.key === "ArrowRight" ? STEP : event.key === "ArrowLeft" ? -STEP : 0;
    const dy = event.key === "ArrowDown" ? STEP : event.key === "ArrowUp" ? -STEP : 0;
    if (!dx && !dy) return;
    event.preventDefault();
    setBox(
      index,
      event.shiftKey
        ? { ...box, w: clamp(box.w + dx, STEP, 1 - box.x), h: clamp(box.h + dy, STEP, 1 - box.y) }
        : { ...box, x: clamp(box.x + dx, 0, 1 - box.w), y: clamp(box.y + dy, 0, 1 - box.h) },
    );
  };

  if (failed === file) {
    return <p className="text-sm text-destructive">This browser cannot open that picture.</p>;
  }
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">Drag on the picture to draw a box.</p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-10 sm:h-7"
          disabled={disabled || !ready}
          onClick={() =>
            onOptions({ ...options, boxes: [...boxes, { x: 0.35, y: 0.4, w: 0.3, h: 0.1 }] })
          }
        >
          <Plus />
          Add box
        </Button>
      </div>
      <div className="flex justify-center">
        <div
          ref={host}
          data-testid="redact-image-area"
          className={cn(
            "relative max-w-full overflow-hidden rounded-xl border border-ink/10 bg-card select-none",
            // Dragging must draw, not scroll the page.
            disabled ? "" : "cursor-crosshair touch-none",
          )}
          onPointerDown={(event) => begin(event, "draw", -1)}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
        >
          {ready ? null : (
            <p className="flex h-60 w-80 max-w-full items-center justify-center text-sm text-muted-foreground">
              Opening the picture…
            </p>
          )}
          <canvas
            ref={view}
            className={cn("block max-h-[42rem] max-w-full", !ready && "hidden")}
            role="img"
            aria-label="The picture with the hidden areas"
          />
          {ready
            ? boxes.map((box, index) => (
                <div
                  key={index}
                  role="group"
                  tabIndex={disabled ? -1 : 0}
                  aria-label={`Hidden area ${index + 1}. Arrow keys move it, Shift and arrows resize it, Delete removes it.`}
                  className="group/box absolute cursor-move outline outline-2 outline-signal focus-visible:outline-4"
                  style={{
                    left: `${box.x * 100}%`,
                    top: `${box.y * 100}%`,
                    width: `${box.w * 100}%`,
                    height: `${box.h * 100}%`,
                  }}
                  onPointerDown={(event) => begin(event, "move", index)}
                  onKeyDown={(event) => onKey(event, index)}
                >
                  {disabled ? null : (
                    <>
                      <button
                        type="button"
                        aria-label={`Remove area ${index + 1}`}
                        className="absolute top-0 right-0 flex size-8 items-center justify-center rounded-bl-lg bg-card text-ink shadow-sm ring-1 ring-ink/15 sm:size-6"
                        onPointerDown={(event) => event.stopPropagation()}
                        onKeyDown={(event) => event.stopPropagation()}
                        onClick={() => remove(index)}
                      >
                        <X className="size-3.5" />
                      </button>
                      <span
                        aria-hidden
                        className="absolute right-0 bottom-0 size-7 cursor-nwse-resize rounded-tl-lg bg-signal sm:size-4"
                        onPointerDown={(event) => begin(event, "size", index)}
                      />
                    </>
                  )}
                </div>
              ))
            : null}
        </div>
      </div>
    </div>
  );
}

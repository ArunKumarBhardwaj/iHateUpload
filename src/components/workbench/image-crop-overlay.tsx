"use client";

import { useEffect, useId, useRef, useState } from "react";

import { cropPixels, moveBox, sizeBox } from "@/lib/crop-box";
import type { RatioBox } from "@/lib/tool-options";

type DragKind = "move" | "se";
type Size = { width: number; height: number };

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

export function ImageCropOverlay({
  file,
  box,
  onBox,
  disabled,
  label,
  outputSize = (size) => size,
}: {
  file: File;
  box: RatioBox;
  onBox: (box: RatioBox) => void;
  disabled: boolean;
  label: string;
  /** The size the tool works at, when very large photos are scaled down first. */
  outputSize?: (size: Size) => Size;
}) {
  const sizeId = useId();
  const [size, setSize] = useState<Size | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    kind: DragKind;
    startX: number;
    startY: number;
    origin: RatioBox;
  } | null>(null);
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    const next = URL.createObjectURL(file);
    // An object URL is an external resource: it must be created and revoked in the effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);

  const onPointerDown = (
    event: React.PointerEvent<HTMLElement>,
    kind: DragKind,
  ) => {
    if (disabled) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      kind,
      startX: event.clientX,
      startY: event.clientY,
      origin: { ...box },
    };
  };

  const onPointerMove = (event: React.PointerEvent<HTMLElement>) => {
    const active = drag.current;
    const host = hostRef.current;
    if (!active || !host) return;
    const rect = host.getBoundingClientRect();
    const dx = (event.clientX - active.startX) / rect.width;
    const dy = (event.clientY - active.startY) / rect.height;
    onBox((active.kind === "move" ? moveBox : sizeBox)(active.origin, dx, dy));
  };

  // Arrow keys step by 1% of the picture, or 10% with Shift.
  const onKeyDown = (event: React.KeyboardEvent<HTMLElement>, kind: DragKind) => {
    const way = ARROWS[event.key];
    if (!way || disabled) return;
    event.preventDefault();
    const step = event.shiftKey ? 0.1 : 0.01;
    onBox((kind === "move" ? moveBox : sizeBox)(box, way[0] * step, way[1] * step));
  };

  const endDrag = () => {
    drag.current = null;
  };

  const kept = size ? cropPixels(size, box) : null;

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-medium text-ink">{label}</p>
        {kept ? (
          <p id={sizeId} className="text-sm text-muted-foreground tabular-nums">
            {kept.width} × {kept.height} px
          </p>
        ) : null}
      </div>
      <div
        ref={hostRef}
        className="relative overflow-hidden rounded-xl border border-ink/10 bg-muted/40"
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={url}
            alt=""
            draggable={false}
            className="block w-full select-none"
            onLoad={(e) => setSize(outputSize({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight }))}
          />
        ) : (
          <div className="flex aspect-[4/3] items-center justify-center text-sm text-muted-foreground">
            Reading the picture…
          </div>
        )}
        <div
          className="pointer-events-none absolute rounded-md border-2 border-signal shadow-[0_0_0_200rem_rgba(17,18,20,0.5)]"
          style={{
            left: `${box.x * 100}%`,
            top: `${box.y * 100}%`,
            width: `${box.w * 100}%`,
            height: `${box.h * 100}%`,
          }}
        >
          <button
            type="button"
            aria-label="Move the area. Arrow keys work too"
            aria-describedby={sizeId}
            className="pointer-events-auto absolute inset-0 cursor-move touch-none rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-default"
            disabled={disabled}
            onPointerDown={(event) => onPointerDown(event, "move")}
            onKeyDown={(event) => onKeyDown(event, "move")}
          />
          <button
            type="button"
            aria-label="Resize the area. Arrow keys work too"
            aria-describedby={sizeId}
            className="pointer-events-auto absolute -bottom-2 -right-2 size-10 cursor-nwse-resize touch-none rounded-full border border-signal bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-default sm:size-5"
            disabled={disabled}
            onPointerDown={(event) => onPointerDown(event, "se")}
            onKeyDown={(event) => onKeyDown(event, "se")}
          />
        </div>
      </div>
    </div>
  );
}

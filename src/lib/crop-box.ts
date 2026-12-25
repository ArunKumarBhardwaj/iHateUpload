/** The crop box people drag on a picture: where it may go, and which pixels it keeps. */
import type { RatioBox } from "@/lib/tool-options";

/** Smallest side of the box, as a share of the picture. Any smaller and it cannot be grabbed again. */
export const MIN_SIDE = 0.05;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** The pixels a box keeps. Edges are rounded, not sizes, so the area never runs past the picture. */
export function cropPixels(size: { width: number; height: number }, box: RatioBox) {
  const span = (start: number, length: number, total: number) => {
    const from = clamp(Math.round(start * total), 0, total - 1);
    const to = clamp(Math.round((start + length) * total), from + 1, total);
    return [from, to - from] as const;
  };
  const [left, width] = span(box.x, box.w, size.width);
  const [top, height] = span(box.y, box.h, size.height);
  return { left, top, width, height };
}

/** The box moved by a share of the picture, stopped at the edges. */
export function moveBox(box: RatioBox, dx: number, dy: number): RatioBox {
  return { ...box, x: clamp(box.x + dx, 0, 1 - box.w), y: clamp(box.y + dy, 0, 1 - box.h) };
}

/** The bottom right corner moved by a share of the picture. */
export function sizeBox(box: RatioBox, dw: number, dh: number): RatioBox {
  return {
    ...box,
    w: clamp(box.w + dw, Math.min(MIN_SIDE, 1 - box.x), 1 - box.x),
    h: clamp(box.h + dh, Math.min(MIN_SIDE, 1 - box.y), 1 - box.y),
  };
}

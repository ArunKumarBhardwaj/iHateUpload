import type { PDFPageProxy } from "pdfjs-dist";

type Ctx = CanvasRenderingContext2D;
/** A drawing surface, so the same code runs in a tab and in tests. */
export type Surface = { ctx: Ctx; canvas: HTMLCanvasElement; jpeg: () => Promise<Uint8Array>; free: () => void };
export type MakeSurface = (width: number, height: number) => Surface;

export const browserSurface: MakeSurface = (width, height) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas is not available in this browser.");
  return {
    ctx,
    canvas,
    jpeg: async () => {
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.88));
      if (!blob) throw new Error("This page is too big to redraw on this device.");
      return new Uint8Array(await blob.arrayBuffer());
    },
    free: () => {
      canvas.width = 0;
      canvas.height = 0;
    },
  };
};

const MAX_SIDE = 5000;

/** Draws a page the way a reader sees it: comments, filled fields and boxes included. */
export async function drawPage(page: PDFPageProxy, wanted: number, make: MakeSurface) {
  const natural = page.getViewport({ scale: 1 });
  const scale = Math.min(wanted, MAX_SIDE / Math.max(natural.width, natural.height));
  const viewport = page.getViewport({ scale });
  const surface = make(Math.max(1, Math.ceil(viewport.width)), Math.max(1, Math.ceil(viewport.height)));
  surface.ctx.fillStyle = "#ffffff";
  surface.ctx.fillRect(0, 0, surface.canvas.width, surface.canvas.height);
  await page.render({ canvas: surface.canvas, canvasContext: surface.ctx, viewport }).promise;
  return { surface, viewport, natural };
}

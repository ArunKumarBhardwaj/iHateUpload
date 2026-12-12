/**
 * The drawing behind the image tools. The live preview and the saved file run
 * the same code; the preview just starts from a smaller picture.
 */
import { SOCIAL_SIZES, placeInFrame, planJoin } from "./layout";
import { cutColour, edgeColour, hexToRgb, mosaicGrid, visibleBox } from "./pixels";
import type { ImageToolOptions } from "./settings";
import { clampCanvasSize, currentCanvasLimits } from "@/lib/pdf-image";

type Options<K extends ImageToolOptions["kind"]> = Extract<ImageToolOptions, { kind: K }>;

export function newCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas is not available in this browser.");
  ctx.imageSmoothingQuality = "high";
  return { canvas, ctx };
}

export function freeCanvas(canvas: HTMLCanvasElement) {
  canvas.width = 0;
  canvas.height = 0;
}

function copyOf(source: HTMLCanvasElement) {
  const copy = newCanvas(source.width, source.height);
  copy.ctx.drawImage(source, 0, 0);
  return copy;
}

/** Each hidden area is cut down to a few averaged cells first, so blur and mosaic lose the detail for good. */
export function hideAreas(source: HTMLCanvasElement, o: Options<"image-redact">) {
  const { canvas, ctx } = copyOf(source);
  for (const box of o.boxes) {
    // Round outwards: a sliver of a letter at the edge is still readable.
    const x = Math.max(0, Math.floor(box.x * canvas.width));
    const y = Math.max(0, Math.floor(box.y * canvas.height));
    const w = Math.min(canvas.width, Math.ceil((box.x + box.w) * canvas.width)) - x;
    const h = Math.min(canvas.height, Math.ceil((box.y + box.h) * canvas.height)) - y;
    if (w < 1 || h < 1) continue;
    if (o.style === "black") {
      ctx.fillStyle = "#000000";
      ctx.fillRect(x, y, w, h);
      continue;
    }
    const { cols, rows } = mosaicGrid(w, h);
    const small = averageCells(ctx.getImageData(x, y, w, h), cols, rows);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.clearRect(x, y, w, h);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(small, x, y, w, h);
    if (o.style === "blur") {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(small, x, y, w, h);
    }
    ctx.restore();
    freeCanvas(small);
  }
  return canvas;
}

function averageCells(area: ImageData, cols: number, rows: number) {
  const { canvas, ctx } = newCanvas(cols, rows);
  const out = ctx.createImageData(cols, rows);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x0 = Math.floor((col * area.width) / cols);
      const x1 = Math.max(x0 + 1, Math.floor(((col + 1) * area.width) / cols));
      const y0 = Math.floor((row * area.height) / rows);
      const y1 = Math.max(y0 + 1, Math.floor(((row + 1) * area.height) / rows));
      const sum = [0, 0, 0, 0];
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * area.width + x) * 4;
          for (let c = 0; c < 4; c++) sum[c] += area.data[i + c];
        }
      }
      const n = (x1 - x0) * (y1 - y0);
      for (let c = 0; c < 4; c++) out.data[(row * cols + col) * 4 + c] = sum[c] / n;
    }
  }
  ctx.putImageData(out, 0, 0);
  return canvas;
}

export function stampText(source: HTMLCanvasElement, o: Options<"image-watermark">) {
  const { canvas, ctx } = copyOf(source);
  const text = o.text.trim();
  if (!text) return canvas;
  const { width: W, height: H } = canvas;
  const short = Math.min(W, H);
  let size = Math.max(4, (short * o.size) / 100);
  const setFont = () => {
    ctx.font = `600 ${size}px "Helvetica Neue", Arial, "Noto Sans", sans-serif`;
  };
  setFont();
  const turn = (o.rotation * Math.PI) / 180;
  if (o.spot !== "tile") {
    // One stamp must fit inside the photo, however long the text.
    const room = W * 0.92;
    const wide = ctx.measureText(text).width * Math.abs(Math.cos(turn)) + size * Math.abs(Math.sin(turn));
    if (wide > room) {
      size *= room / wide;
      setFont();
    }
  }
  const textW = ctx.measureText(text).width;
  ctx.globalAlpha = o.opacity / 100;
  ctx.fillStyle = o.color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // A faint edge in the opposite shade keeps white text readable on white.
  const [r, g, b] = hexToRgb(o.color);
  ctx.strokeStyle = r * 0.3 + g * 0.6 + b * 0.1 > 128 ? "rgba(0,0,0,0.45)" : "rgba(255,255,255,0.45)";
  ctx.lineWidth = Math.max(0.5, size * 0.05);
  ctx.lineJoin = "round";
  const stamp = (x: number, y: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.strokeText(text, 0, 0);
    ctx.fillText(text, 0, 0);
    ctx.restore();
  };

  if (o.spot === "tile") {
    const stepX = textW + size * 2.5;
    const stepY = size * 4;
    const reach = Math.hypot(W, H) / 2;
    ctx.translate(W / 2, H / 2);
    ctx.rotate(turn);
    const rows = Math.ceil(reach / stepY);
    const cols = Math.ceil(reach / stepX) + 1;
    for (let row = -rows; row <= rows; row++) {
      for (let col = -cols; col <= cols; col++) {
        const x = col * stepX + (row % 2 === 0 ? 0 : stepX / 2);
        ctx.strokeText(text, x, row * stepY);
        ctx.fillText(text, x, row * stepY);
      }
    }
    return canvas;
  }
  const halfW = (textW * Math.abs(Math.cos(turn)) + size * Math.abs(Math.sin(turn))) / 2;
  const halfH = (textW * Math.abs(Math.sin(turn)) + size * Math.abs(Math.cos(turn))) / 2;
  const pad = short * 0.03;
  const left = o.spot === "tl" || o.spot === "bl";
  const top = o.spot === "tl" || o.spot === "tr";
  if (o.spot === "center") stamp(W / 2, H / 2);
  else stamp(left ? pad + halfW : W - pad - halfW, top ? pad + halfH : H - pad - halfH);
  return canvas;
}

/** `scale` is how much smaller the sources are than the real pictures, so the gap shrinks with them. */
export function joinPictures(sources: HTMLCanvasElement[], o: Options<"image-join">, scale = 1) {
  const plan = planJoin(sources, { ...o, gap: o.gap * scale });
  const box = clampCanvasSize(plan.width, plan.height, currentCanvasLimits());
  const { canvas, ctx } = newCanvas(box.width, box.height);
  ctx.fillStyle = o.background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(canvas.width / plan.width, canvas.height / plan.height);
  sources.forEach((source, i) => {
    const at = plan.placed[i];
    ctx.drawImage(source, at.x, at.y, at.width, at.height);
  });
  return { canvas, shrunk: box.scale < 1 };
}

/** Null when nothing is left, which means the tolerance swallowed the picture. */
export function cutBackground(source: HTMLCanvasElement, o: Options<"image-cutout">) {
  const { canvas, ctx } = copyOf(source);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const colour = o.colour === "auto" ? edgeColour(image) : hexToRgb(o.colour);
  cutColour(image, colour, o.tolerance, o.reach);
  const box = visibleBox(image);
  if (!box) {
    freeCanvas(canvas);
    return null;
  }
  ctx.putImageData(image, 0, 0);
  if (!o.trim) return canvas;
  const trimmed = newCanvas(box.width, box.height);
  trimmed.ctx.drawImage(canvas, -box.x, -box.y);
  freeCanvas(canvas);
  return trimmed.canvas;
}

export function roundCorners(source: HTMLCanvasElement, o: Options<"image-round">) {
  const { width, height } = source;
  const short = Math.min(width, height);
  const circle = o.shape === "circle";
  const { canvas, ctx } = circle ? newCanvas(short, short) : newCanvas(width, height);
  ctx.beginPath();
  if (circle) ctx.arc(short / 2, short / 2, short / 2, 0, Math.PI * 2);
  else ctx.roundRect(0, 0, width, height, (short * o.radius) / 100);
  ctx.clip();
  ctx.drawImage(source, (canvas.width - width) / 2, (canvas.height - height) / 2);
  return canvas;
}

export function fitToSocial(source: HTMLCanvasElement, o: Options<"social">, scale = 1) {
  const size = SOCIAL_SIZES.find((s) => s.id === o.size) ?? SOCIAL_SIZES[0];
  const { canvas, ctx } = newCanvas(size.width * scale, size.height * scale);
  if (o.fit === "fit") {
    if (o.background === "blur") {
      // Down to a few pixels and back up: a blur every browser draws the same way.
      const small = newCanvas(Math.max(2, Math.round((16 * size.width) / size.height)), 16);
      const at = placeInFrame(source, small.canvas, "fill");
      small.ctx.drawImage(source, at.x, at.y, at.width, at.height);
      ctx.drawImage(small.canvas, 0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "rgba(0,0,0,0.12)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      freeCanvas(small.canvas);
    } else {
      ctx.fillStyle = o.background;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  } else {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  const at = placeInFrame(source, canvas, o.fit);
  ctx.drawImage(source, at.x, at.y, at.width, at.height);
  return canvas;
}

import { clampCanvasSize, currentCanvasLimits } from "@/lib/pdf-image";
import { heicFileToJpegBlob, sniffImageKind } from "@/lib/processors";
import { freeCanvas, newCanvas } from "./effects";

export type Decoded = {
  canvas: HTMLCanvasElement;
  /** Size of the picture itself, before any limit. */
  width: number;
  height: number;
};

const isSvg = (file: File) => file.type === "image/svg+xml" || /\.svg$/i.test(file.name);

/**
 * An SVG with no width and height has no size of its own, and browsers then
 * disagree on one. Its viewBox settles it.
 */
export async function svgSource(file: File): Promise<{ text: string; width: number; height: number }> {
  const doc = new DOMParser().parseFromString(await file.text(), "image/svg+xml");
  const root = doc.documentElement;
  if (root.nodeName.toLowerCase() !== "svg" || doc.querySelector("parsererror")) {
    throw new Error("is not a readable SVG");
  }
  const view = (root.getAttribute("viewBox") ?? "").trim().split(/[\s,]+/).map(Number);
  const hasView = view.length === 4 && view.every(Number.isFinite) && view[2] > 0 && view[3] > 0;
  const PX: Record<string, number> = { "": 1, px: 1, pt: 96 / 72, pc: 16, in: 96, cm: 96 / 2.54, mm: 96 / 25.4 };
  const length = (name: string) => {
    const match = /^\s*([\d.]+)\s*(px|pt|pc|in|cm|mm)?\s*$/.exec(root.getAttribute(name) ?? "");
    return match ? Number(match[1]) * PX[match[2] ?? ""] : 0;
  };
  let width = length("width");
  let height = length("height");
  if (!width && !height) [width, height] = hasView ? [view[2], view[3]] : [300, 150];
  else if (!width) width = hasView ? (height * view[2]) / view[3] : height;
  else if (!height) height = hasView ? (width * view[3]) / view[2] : width;
  if (!hasView) root.setAttribute("viewBox", `0 0 ${width} ${height}`);
  root.setAttribute("width", String(width));
  root.setAttribute("height", String(height));
  return { text: new XMLSerializer().serializeToString(doc), width, height };
}

/** Through an `<img>`, which runs no scripts and loads nothing from the network. */
export async function drawSvg(file: File, sizeFor: (width: number, height: number) => [number, number]) {
  const svg = await svgSource(file);
  const [w, h] = sizeFor(svg.width, svg.height);
  const box = clampCanvasSize(w, h, currentCanvasLimits());
  const sized = svg.text
    .replace(/(<svg[^>]*?\swidth=")[^"]*/, `$1${box.width}`)
    .replace(/(<svg[^>]*?\sheight=")[^"]*/, `$1${box.height}`);
  const url = URL.createObjectURL(new Blob([sized], { type: "image/svg+xml" }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { canvas, ctx } = newCanvas(box.width, box.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return { canvas, width: Math.round(w), height: Math.round(h) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function drawSvgAt(file: File, scale: number | null, width: number): Promise<Decoded> {
  return drawSvg(file, (w, h) => (scale !== null ? [w * scale, h * scale] : [width, (h * width) / w]));
}

/** Any picture this browser can show, plus HEIC, onto a canvas no bigger than `maxEdge`. */
export async function decodePicture(file: File, maxEdge = Infinity): Promise<Decoded> {
  const limits = currentCanvasLimits();
  const cap = { ...limits, maxEdge: Math.min(limits.maxEdge, maxEdge) };
  if (isSvg(file)) {
    const { canvas, width, height } = await drawSvg(file, (w, h) => [w, h]);
    const box = clampCanvasSize(canvas.width, canvas.height, cap);
    if (box.scale === 1) return { canvas, width, height };
    const small = newCanvas(box.width, box.height);
    small.ctx.drawImage(canvas, 0, 0, box.width, box.height);
    freeCanvas(canvas);
    return { canvas: small.canvas, width, height };
  }
  let bitmap: ImageBitmap;
  try {
    const heic = /\.hei[cf]$/i.test(file.name) || (await sniffImageKind(file)) === "heic";
    bitmap = await createImageBitmap(heic ? await heicFileToJpegBlob(file, 0.95) : file);
  } catch {
    throw new Error("could not be opened as a picture in this browser");
  }
  try {
    const { width, height } = bitmap;
    const box = clampCanvasSize(width, height, cap);
    const { canvas, ctx } = newCanvas(box.width, box.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return { canvas, width, height };
  } finally {
    bitmap.close();
  }
}

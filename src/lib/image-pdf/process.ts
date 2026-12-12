/** Any pictures, in list order, into one PDF. Every picture-to-PDF tool runs this. */
import { PDFDocument, PDFName, type PDFPage, type PDFRef } from "@cantoo/pdf-lib";
import type { FileItem, ResultItem } from "@/lib/job";
import { decodePicture, drawSvg, svgSource } from "@/lib/image-tools/decode";
import { freeCanvas, newCanvas } from "@/lib/image-tools/effects";
import { orientationOf } from "@/lib/image-tools/photo-metadata";
import { loadPdfJs } from "@/lib/pdfjs";
import { encodeCanvasBlob, heicFileToJpegBlob, pdfBlob, sniffImageKind } from "@/lib/processors";
import { openJpeg } from "@/lib/tiff/browser";
import { openTiff } from "@/lib/tiff/read";
import type { ToolOptions } from "@/lib/tool-options";
import { embedPicture } from "./embed";
import { isSideways, num, placePicture, uprightMatrix, type PageSetup } from "./layout";
import { drawingResources, readSvgShapes, type SvgDrawing } from "./svg";

type ProgressFn = (ratio: number) => void;

const breathe = () => new Promise<void>((resolve) => setTimeout(resolve));

/** CSS pixels are 96 to the inch, PDF points 72. */
const SVG_POINT = 0.75;
/** Longest side of an SVG that has to be saved as a picture. */
const SVG_PICTURE_EDGE = 4096;

type Kind = "tiff" | "svg" | "jpeg" | "png" | "heic" | "other";

/** Goes by the file's own first bytes: names are often wrong. */
async function kindOf(file: File): Promise<Kind> {
  const sniffed = await sniffImageKind(file);
  if (sniffed !== "unknown") return sniffed;
  const [a, b, c, d] = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  if ((a === 0x49 && b === 0x49 && (c === 42 || c === 43) && d === 0) || (a === 0x4d && b === 0x4d && c === 0 && (d === 42 || d === 43))) {
    return "tiff";
  }
  if (file.type === "image/svg+xml" || /\.svg$/i.test(file.name)) return "svg";
  if (/\.hei[cf]$/i.test(file.name)) return "heic";
  return /\.tiff?$/i.test(file.name) ? "tiff" : "other";
}

const addContent = (pdf: PDFDocument, page: PDFPage, commands: string) =>
  page.node.addContentStream(pdf.context.register(pdf.context.flateStream(commands)));

function addImagePage(
  pdf: PDFDocument,
  image: PDFRef,
  /** Size on paper as the picture is stored, in points. */
  size: { width: number; height: number },
  setup: PageSetup,
  orientation = 1,
) {
  const turned = isSideways(orientation);
  const { page: pageSize, box } = turned
    ? placePicture(size.height, size.width, setup)
    : placePicture(size.width, size.height, setup);
  const page = pdf.addPage(pageSize);
  const name = page.node.newXObject("Im", image);
  addContent(pdf, page, `q ${uprightMatrix(orientation, box).map(num).join(" ")} cm ${name} Do Q`);
}

/** Pixels of a canvas on white paper, three bytes each. */
function canvasRgb(canvas: HTMLCanvasElement): Uint8Array {
  const { data } = canvas.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, canvas.width, canvas.height);
  const rgb = new Uint8Array((data.length / 4) * 3);
  for (let i = 0, o = 0; i < data.length; i += 4, o += 3) {
    const a = data[i + 3];
    for (let c = 0; c < 3; c++) rgb[o + c] = a === 255 ? data[i + c] : Math.round((data[i + c] * a + 255 * (255 - a)) / 255);
  }
  return rgb;
}

function addDrawingPage(pdf: PDFDocument, drawing: SvgDrawing, setup: PageSetup) {
  const { width, height } = drawing;
  const { page: pageSize, box } = placePicture(width * SVG_POINT, height * SVG_POINT, setup);
  const page = pdf.addPage(pageSize);
  page.node.set(PDFName.of("Resources"), pdf.context.obj(drawingResources(pdf, drawing)));
  const [sx, sy] = [box.width / width, box.height / height];
  addContent(
    pdf,
    page,
    `q ${[sx, 0, 0, -sy, box.x, box.y + box.height].map(num).join(" ")} cm 0 0 ${num(width)} ${num(height)} re W n\n${drawing.commands}\nQ`,
  );
}

const TILE = 8;
/** How far one 8 by 8 patch may differ on average, out of 255. Edges blur a little differently. */
const PATCH_LIMIT = 40;

/** The shapes are only trusted once they look the same as the browser's own drawing. */
async function looksRight(file: File, drawing: SvgDrawing): Promise<boolean> {
  const pdf = await PDFDocument.create();
  addDrawingPage(pdf, drawing, { page: "fit", margin: "none" });
  const { getDocument } = await loadPdfJs();
  const doc = await getDocument({ data: await pdf.save() }).promise;
  try {
    const page = await doc.getPage(1);
    const natural = page.getViewport({ scale: 1 });
    const scale = 800 / Math.max(natural.width, natural.height);
    const [w, h] = [Math.max(1, Math.round(natural.width * scale)), Math.max(1, Math.round(natural.height * scale))];
    const ours = newCanvas(w, h);
    await page.render({ canvas: ours.canvas, canvasContext: ours.ctx, viewport: page.getViewport({ scale }) }).promise;
    const theirs = (await drawSvg(file, () => [w, h])).canvas;
    const [a, b] = [canvasRgb(ours.canvas), canvasRgb(theirs)];
    const same = theirs.width === w && theirs.height === h;
    freeCanvas(ours.canvas);
    freeCanvas(theirs);
    if (!same) return false;
    for (let top = 0; top < h; top += TILE) {
      for (let left = 0; left < w; left += TILE) {
        const sum = [0, 0, 0];
        for (let y = top; y < Math.min(h, top + TILE); y++) {
          for (let x = left; x < Math.min(w, left + TILE); x++) {
            for (let c = 0; c < 3; c++) sum[c] += a[(y * w + x) * 3 + c] - b[(y * w + x) * 3 + c];
          }
        }
        if (sum.some((s) => Math.abs(s) > PATCH_LIMIT * TILE * TILE)) return false;
      }
    }
    return true;
  } finally {
    await doc.loadingTask.destroy();
  }
}

async function addSvg(pdf: PDFDocument, file: File, setup: PageSetup): Promise<string | undefined> {
  const source = await svgSource(file);
  const read = await readSvgShapes(source);
  if ("drawing" in read && (await looksRight(file, read.drawing))) {
    addDrawingPage(pdf, read.drawing, setup);
    return undefined;
  }
  const { canvas } = await drawSvg(file, (w, h) => {
    const scale = SVG_PICTURE_EDGE / Math.max(w, h);
    return [w * scale, h * scale];
  });
  const { width, height } = canvas;
  const image = await embedPicture(pdf, { kind: "rgb", data: canvasRgb(canvas) }, width, height);
  freeCanvas(canvas);
  addImagePage(pdf, image, { width: source.width * SVG_POINT, height: source.height * SVG_POINT }, setup);
  return `uses ${"because" in read ? read.because : "effects PDF cannot copy"}, so it was saved as a ${width} × ${height} picture`;
}

async function addTiff(
  pdf: PDFDocument,
  file: File,
  setup: PageSetup,
  onProgress: ProgressFn,
): Promise<string | undefined> {
  const pages = openTiff(new Uint8Array(await file.arrayBuffer()), openJpeg);
  const notes: string[] = [];
  const failed: number[] = [];
  let reason = "";
  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    try {
      const { picture, note } = await page.load();
      if (note) notes.push(`page ${i + 1} ${note}`);
      const image =
        picture.kind === "jpeg"
          ? (await pdf.embedJpg(picture.data)).ref
          : await embedPicture(pdf, picture, page.width, page.height);
      const inch = { x: page.dpi?.x ?? 72, y: page.dpi?.y ?? 72 };
      addImagePage(pdf, image, { width: (page.width * 72) / inch.x, height: (page.height * 72) / inch.y }, setup, page.orientation);
    } catch (error) {
      failed.push(i + 1);
      reason = error instanceof Error ? error.message : "could not be read";
    }
    onProgress((i + 1) / pages.length);
    await breathe();
  }
  if (failed.length === pages.length) throw new Error(reason);
  if (failed.length) notes.push(`page ${failed.join(", ")} was left out because it ${reason}`);
  return notes.join("; ") || undefined;
}

async function addPicture(
  pdf: PDFDocument,
  file: File,
  setup: PageSetup,
  onProgress: ProgressFn,
): Promise<string | undefined> {
  const kind = await kindOf(file);
  if (kind === "tiff") return addTiff(pdf, file, setup, onProgress);
  if (kind === "svg") return addSvg(pdf, file, setup);
  if (kind === "jpeg" || kind === "heic") {
    const jpeg = kind === "jpeg" ? file : await heicFileToJpegBlob(file, 0.92);
    const bytes = new Uint8Array(await jpeg.arrayBuffer());
    const image = await pdf.embedJpg(bytes);
    addImagePage(pdf, image.ref, image, setup, orientationOf(bytes));
    return undefined;
  }
  if (kind === "png") {
    const image = await pdf.embedPng(new Uint8Array(await file.arrayBuffer()));
    addImagePage(pdf, image.ref, image, setup);
    return undefined;
  }
  const { canvas, width, height } = await decodePicture(file);
  const size = { width, height };
  const note = canvas.width < width ? `was too big for this device, so it was saved at ${canvas.width} × ${canvas.height}` : undefined;
  if (file.type === "image/webp" || /\.(webp|avif)$/i.test(file.name)) {
    // Photo formats: lossless pixels would be many times the size of the file.
    const solid = newCanvas(canvas.width, canvas.height);
    solid.ctx.fillStyle = "#ffffff";
    solid.ctx.fillRect(0, 0, canvas.width, canvas.height);
    solid.ctx.drawImage(canvas, 0, 0);
    const jpeg = await encodeCanvasBlob(solid.canvas, "image/jpeg", 0.92);
    freeCanvas(solid.canvas);
    addImagePage(pdf, (await pdf.embedJpg(new Uint8Array(await jpeg.arrayBuffer()))).ref, size, setup);
  } else {
    addImagePage(pdf, await embedPicture(pdf, { kind: "rgb", data: canvasRgb(canvas) }, canvas.width, canvas.height), size, setup);
  }
  freeCanvas(canvas);
  return note;
}

export async function processPicturesToPdf(
  files: FileItem[],
  onProgress: ProgressFn,
  options: ToolOptions,
): Promise<ResultItem[]> {
  if (files.length === 0) throw new Error("Add a picture first.");
  const setup: PageSetup = options.kind === "image-pdf" ? options : { page: "fit", margin: "none" };
  const pdf = await PDFDocument.create();
  const notes: string[] = [];
  const skipped: string[] = [];
  for (let i = 0; i < files.length; i++) {
    const { file, name } = files[i];
    const before = pdf.getPageCount();
    try {
      const note = await addPicture(pdf, file, setup, (part) => onProgress((i + part) / (files.length + 1)));
      if (note) notes.push(`${name}: ${note}.`);
    } catch (error) {
      while (pdf.getPageCount() > before) pdf.removePage(pdf.getPageCount() - 1);
      const why = error instanceof Error && /^(is|has|uses|stores|holds|could) /.test(error.message) ? error.message : "could not be read";
      skipped.push(`${name} ${why}`);
    }
    onProgress((i + 1) / (files.length + 1));
    await breathe();
  }
  const pages = pdf.getPageCount();
  if (pages === 0) throw new Error(`${skipped.join(". ")}.`);
  if (skipped.length) notes.push(`Skipped: ${skipped.join("; ")}.`);
  const blob = pdfBlob(await pdf.save());
  onProgress(1);
  return [
    {
      id: crypto.randomUUID(),
      name: files.length === 1 ? `${files[0].name.replace(/\.[^.]+$/, "")}.pdf` : "images.pdf",
      size: blob.size,
      blob,
      originalSize: files.reduce((sum, f) => sum + f.size, 0),
      note: notes.join(" ") || undefined,
    },
  ];
}

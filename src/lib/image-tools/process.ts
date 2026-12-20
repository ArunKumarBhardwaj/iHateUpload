/** Runs the image tools on files and names what comes out. */
import { batchBaseNames, numberedBase } from "@/lib/batch";
import type { FileItem, ResultItem } from "@/lib/job";
import {
  canvasToKindBlob,
  encodeCanvasBlob,
  extForKind,
  heicFileToJpegBlob,
} from "@/lib/processors";
import type { ToolOptions } from "@/lib/tool-options";
import { decodePicture, drawSvgAt, type Decoded } from "./decode";
import {
  cutBackground,
  editPhoto,
  frameScreenshot,
  fitToSocial,
  freeCanvas,
  hideAreas,
  joinPictures,
  newCanvas,
  roundCorners,
  blackAndWhite,
  stampText,
} from "./effects";
import { gifWriter } from "./gif";
import { buildIco } from "./ico";
import { SOCIAL_SIZES, placeInFrame, planTiles } from "./layout";
import { cleanPhoto, photoKind, readPhotoMetadata } from "./photo-metadata";
import { IMAGE_DEFAULTS, type ImageToolOptions, type PhotoFormat } from "./settings";

type ProgressFn = (ratio: number) => void;
type Options<K extends ImageToolOptions["kind"]> = Extract<ImageToolOptions, { kind: K }>;
type OutKind = "jpeg" | "png" | "webp";

function expect<K extends ImageToolOptions["kind"]>(options: ToolOptions, kind: K): Options<K> {
  if (options.kind !== kind) throw new Error("This tool is missing its settings.");
  return options as Options<K>;
}

function result(item: FileItem, name: string, blob: Blob, note?: string): ResultItem {
  return { id: crypto.randomUUID(), name, size: blob.size, blob, originalSize: item.size, note };
}

/** Formats that can be see-through, or came without loss, stay that way as PNG. */
function outKind(file: File): OutKind {
  const solid = /^image\/(jpeg|hei[cf]|bmp)$/.test(file.type) || /\.(jpe?g|hei[cf]|bmp)$/i.test(file.name);
  return solid ? "jpeg" : file.type === "image/webp" || /\.webp$/i.test(file.name) ? "webp" : "png";
}

/** Hands the page a turn, so the progress bar moves between heavy files. */
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve));

/** One bad file in a batch is named on the last result instead of losing the others. */
async function eachFile(
  files: FileItem[],
  onProgress: ProgressFn,
  run: (item: FileItem, base: string, index: number) => Promise<ResultItem[]>,
): Promise<ResultItem[]> {
  if (files.length === 0) throw new Error("Add a picture first.");
  const bases = batchBaseNames(files.map((f) => f.name));
  const results: ResultItem[] = [];
  const failed: string[] = [];
  for (let i = 0; i < files.length; i++) {
    try {
      results.push(...(await run(files[i], bases[i], i)));
    } catch (error) {
      failed.push(`${files[i].name} ${error instanceof Error ? error.message : "could not be read"}`);
    }
    onProgress((i + 1) / files.length);
    await breathe();
  }
  if (results.length === 0) throw new Error(`${failed.join(". ")}.`);
  if (failed.length > 0) {
    const last = results[results.length - 1];
    last.note = [last.note, `Skipped: ${failed.join("; ")}.`].filter(Boolean).join(" ");
  }
  return results;
}

function shrunkNote({ canvas, width, height }: Decoded): string | undefined {
  return canvas.width < Math.floor(width)
    ? `Saved at ${canvas.width} × ${canvas.height}: this device cannot hold the full ${width} × ${height}.`
    : undefined;
}

/** Decode, change, encode. `out` null keeps the file's own format. */
function redraw(
  files: FileItem[],
  onProgress: ProgressFn,
  suffix: string,
  out: OutKind | null,
  change: (canvas: HTMLCanvasElement) => HTMLCanvasElement | null,
) {
  return eachFile(files, onProgress, async (item, base) => {
    const source = await decodePicture(item.file);
    const note = shrunkNote(source);
    const changed = change(source.canvas);
    freeCanvas(source.canvas);
    if (!changed) throw new Error("has nothing left after removing that colour: lower the tolerance");
    const kind = out ?? outKind(item.file);
    const blob = await canvasToKindBlob(changed, kind);
    return [result(item, `${base}-${suffix}.${extForKind(kind)}`, blob, note)];
  });
}

export async function processPhotoMetadata(files: FileItem[], onProgress: ProgressFn) {
  return eachFile(files, onProgress, async (item, base) => {
    const bytes = new Uint8Array(await item.file.arrayBuffer());
    const kind = photoKind(bytes);
    if (kind === "other") {
      const jpeg = await heicFileToJpegBlob(item.file, 0.95);
      const clean = cleanPhoto(new Uint8Array(await jpeg.arrayBuffer()));
      if (!clean) throw new Error("could not be cleaned");
      const blob = new Blob([clean.bytes as BlobPart], { type: "image/jpeg" });
      return [result(item, `${base}-clean.jpg`, blob, "Converted to JPG, which drops everything HEIC had stored.")];
    }
    const found = readPhotoMetadata(bytes).length;
    const { bytes: out } = cleanPhoto(bytes)!;
    const blob = new Blob([out as BlobPart], { type: `image/${kind}` });
    return [
      result(
        item,
        `${base}-clean.${extForKind(kind)}`,
        blob,
        found > 0
          ? `${found} detail${found === 1 ? "" : "s"} removed. The picture is untouched.`
          : "Nothing personal was found in this photo.",
      ),
    ];
  });
}

export function processRedactImage(files: FileItem[], onProgress: ProgressFn, options: ToolOptions) {
  const o = expect(options, "image-redact");
  return redraw(files.slice(0, 1), onProgress, "hidden", null, (c) => hideAreas(c, o));
}

export function processWatermarkImage(files: FileItem[], onProgress: ProgressFn, options: ToolOptions) {
  const o = expect(options, "image-watermark");
  return redraw(files, onProgress, "watermarked", null, (c) => stampText(c, o));
}

export function processCutout(files: FileItem[], onProgress: ProgressFn, options: ToolOptions) {
  const o = expect(options, "image-cutout");
  return redraw(files, onProgress, "transparent", "png", (c) => cutBackground(c, o));
}

export function processPhotoEditor(files: FileItem[], onProgress: ProgressFn, options: ToolOptions) {
  const o = expect(options, "photo-editor");
  return redraw(files, onProgress, "edited", o.format === "jpg" ? "jpeg" : o.format, (c) => editPhoto(c, o));
}

export function processScreenshot(files: FileItem[], onProgress: ProgressFn, options: ToolOptions) {
  const o = expect(options, "screenshot-studio");
  return redraw(files, onProgress, "framed", "png", (c) => frameScreenshot(c, o));
}

export function processRoundImage(files: FileItem[], onProgress: ProgressFn, options: ToolOptions) {
  const o = expect(options, "image-round");
  return redraw(files, onProgress, o.shape === "circle" ? "circle" : "rounded", "png", (c) => roundCorners(c, o));
}

export function processSocialImage(files: FileItem[], onProgress: ProgressFn, options: ToolOptions) {
  const o = expect(options, "social");
  const size = SOCIAL_SIZES.find((s) => s.id === o.size) ?? SOCIAL_SIZES[0];
  return redraw(files, onProgress, `${size.width}x${size.height}`, "jpeg", (c) => fitToSocial(c, o));
}

export async function processJoinImages(files: FileItem[], onProgress: ProgressFn, options: ToolOptions) {
  const o = expect(options, "image-join");
  if (files.length < 2) throw new Error("Add at least two pictures to join.");
  const sources: HTMLCanvasElement[] = [];
  try {
    for (const item of files) {
      try {
        sources.push((await decodePicture(item.file)).canvas);
      } catch (error) {
        throw new Error(`${item.name} ${error instanceof Error ? error.message : "could not be read"}.`);
      }
      onProgress((sources.length / files.length) * 0.8);
    }
    const { canvas, shrunk } = joinPictures(sources, o);
    const kind: OutKind = files.every((f) => outKind(f.file) === "jpeg") ? "jpeg" : "png";
    const note = `${files.length} pictures, ${canvas.width} × ${canvas.height}.${shrunk ? " Scaled down to the largest picture this device can hold." : ""}`;
    const blob = await canvasToKindBlob(canvas, kind);
    onProgress(1);
    const total = files.reduce((sum, f) => sum + f.size, 0);
    return [{ ...result(files[0], `joined.${extForKind(kind)}`, blob, note), originalSize: total }];
  } finally {
    sources.forEach(freeCanvas);
  }
}

export function processSplitImage(files: FileItem[], onProgress: ProgressFn, options: ToolOptions) {
  const o = expect(options, "image-split");
  return eachFile(files, onProgress, async (item, base) => {
    const source = await decodePicture(item.file);
    const { canvas } = source;
    if (canvas.width < o.cols || canvas.height < o.rows) throw new Error("is too small for that many tiles");
    const kind = outKind(item.file);
    const tiles = planTiles(canvas.width, canvas.height, o.rows, o.cols);
    const digits = String(tiles.length).length;
    const results: ResultItem[] = [];
    for (const [i, tile] of tiles.entries()) {
      const piece = newCanvas(tile.width, tile.height);
      piece.ctx.drawImage(canvas, -tile.x, -tile.y);
      const blob = await canvasToKindBlob(piece.canvas, kind);
      const n = String(i + 1).padStart(digits, "0");
      results.push(result(item, `${base}-${n}.${extForKind(kind)}`, blob, `Row ${tile.row + 1}, column ${tile.col + 1}`));
    }
    freeCanvas(canvas);
    return results;
  });
}

export function processConvertImage(files: FileItem[], onProgress: ProgressFn, options: ToolOptions) {
  return convertTo(files, onProgress, expect(options, "image-convert"));
}

/** For the pages that name their format, like WebP to PNG. */
export function processConvertTo(format: PhotoFormat) {
  return (files: FileItem[], onProgress: ProgressFn) =>
    convertTo(files, onProgress, { ...IMAGE_DEFAULTS["image-convert"], format });
}

export function processBatchImages(files: FileItem[], onProgress: ProgressFn, options: ToolOptions) {
  return convertTo(files, onProgress, expect(options, "image-batch"));
}

function convertTo(files: FileItem[], onProgress: ProgressFn, o: Options<"image-convert" | "image-batch">) {
  const batch = o.kind === "image-batch" ? o : null;
  return eachFile(files, onProgress, async (item, base, index) => {
    const source = await decodePicture(item.file, batch?.resize ? batch.maxEdge : Infinity);
    const { canvas } = source;
    try {
      const format = o.format === "auto" ? extForKind(outKind(item.file)) : o.format;
      if (format === "jpg") {
        const ctx = canvas.getContext("2d")!;
        ctx.globalCompositeOperation = "destination-over";
        ctx.fillStyle = o.background;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      const type = format === "jpg" ? "image/jpeg" : `image/${format}`;
      const blob = await encodeCanvasBlob(canvas, type, o.quality / 100);
      if (blob.type !== type) throw new Error("could not be saved: this browser cannot write WebP");
      const name = (batch && numberedBase(batch.prefix, index)) || base;
      const note = batch ? `${source.width} × ${source.height} → ${canvas.width} × ${canvas.height} px` : shrunkNote(source);
      return [result(item, `${name}.${format}`, blob, note)];
    } finally {
      freeCanvas(canvas);
    }
  });
}

export function processSvgToPng(files: FileItem[], onProgress: ProgressFn, options: ToolOptions) {
  const o = expect(options, "svg-png");
  return eachFile(files, onProgress, async (item, base) => {
    const drawn = await drawSvgAt(item.file, o.mode === "scale" ? o.scale : null, o.width);
    const note = shrunkNote(drawn) ?? `${drawn.canvas.width} × ${drawn.canvas.height} pixels`;
    return [result(item, `${base}.png`, await canvasToKindBlob(drawn.canvas, "png"), note)];
  });
}

const FAVICON_HTML = `<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
`;

const MANIFEST = JSON.stringify(
  {
    icons: [192, 512].map((n) => ({ src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: "image/png" })),
  },
  null,
  2,
);

export async function processFavicon(files: FileItem[], onProgress: ProgressFn) {
  const item = files[0];
  if (!item) throw new Error("Add a logo or picture first.");
  const svg = item.file.type === "image/svg+xml" || /\.svg$/i.test(item.name);
  const { canvas: source } = svg
    ? await drawSvgAt(item.file, null, 1024)
    : await decodePicture(item.file);
  const png = async (size: number, background?: string) => {
    const { canvas, ctx } = newCanvas(size, size);
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, size, size);
    }
    // Halving step by step keeps thin lines that one big jump would drop.
    let step = source;
    while (step.width > size * 2 && step.height > size * 2) {
      const half = newCanvas(step.width / 2, step.height / 2);
      half.ctx.drawImage(step, 0, 0, half.canvas.width, half.canvas.height);
      if (step !== source) freeCanvas(step);
      step = half.canvas;
    }
    const at = placeInFrame(step, { width: size, height: size }, "fit");
    ctx.drawImage(step, at.x, at.y, at.width, at.height);
    if (step !== source) freeCanvas(step);
    return new Uint8Array(await (await canvasToKindBlob(canvas, "png")).arrayBuffer());
  };
  const small = [];
  for (const size of [16, 32, 48]) small.push({ size, png: await png(size) });
  onProgress(0.4);
  const ico = buildIco(small);
  const { makeZip } = await import("@/lib/file-tools/zip");
  const text = (s: string) => new TextEncoder().encode(s);
  const zip = await makeZip(
    [
      { name: "favicon.ico", data: ico },
      { name: "favicon-16.png", data: small[0].png },
      { name: "favicon-32.png", data: small[1].png },
      // iPhones paint see-through icons black.
      { name: "apple-touch-icon.png", data: await png(180, "#ffffff") },
      { name: "icon-192.png", data: await png(192) },
      { name: "icon-512.png", data: await png(512) },
      { name: "site.webmanifest", data: text(MANIFEST) },
      { name: "head.html", data: text(FAVICON_HTML) },
    ],
    6,
  );
  freeCanvas(source);
  onProgress(1);
  return [
    result(item, "favicon.zip", new Blob([zip as BlobPart], { type: "application/zip" }), "Every size, a web manifest, and head.html with the tags to paste."),
    result(item, "favicon.ico", new Blob([ico as BlobPart], { type: "image/x-icon" }), "16, 32 and 48 pixels in one file."),
  ];
}

export async function processGif(files: FileItem[], onProgress: ProgressFn, options: ToolOptions) {
  const o = expect(options, "gif");
  if (files.length < 2) throw new Error("Add at least two pictures to make a GIF.");
  let writer: ReturnType<typeof gifWriter> | null = null;
  let size = { width: o.width, height: 0 };
  for (const [i, item] of files.entries()) {
    let source: Decoded;
    try {
      source = await decodePicture(item.file, 2048);
    } catch (error) {
      throw new Error(`${item.name} ${error instanceof Error ? error.message : "could not be read"}.`);
    }
    if (!writer) {
      // The first picture sets the shape of them all.
      size = { width: o.width, height: Math.max(1, Math.round((o.width * source.height) / source.width)) };
      if (size.height > 4096) throw new Error("The first picture is too tall for that width.");
      writer = gifWriter({ ...size, delayMs: o.delayMs, loop: o.loop });
    }
    const { canvas, ctx } = newCanvas(size.width, size.height);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, size.width, size.height);
    const at = placeInFrame(source.canvas, size, o.fit);
    ctx.drawImage(source.canvas, at.x, at.y, at.width, at.height);
    writer.add(ctx.getImageData(0, 0, size.width, size.height));
    freeCanvas(source.canvas);
    freeCanvas(canvas);
    onProgress((i + 1) / files.length);
    await breathe();
  }
  const blob = writer!.finish();
  const total = files.reduce((sum, f) => sum + f.size, 0);
  const seconds = ((files.length * o.delayMs) / 1000).toFixed(1);
  return [
    { ...result(files[0], "animation.gif", blob, `${files.length} frames, ${size.width} × ${size.height}, ${seconds} s.`), originalSize: total },
  ];
}

export function processBlackWhiteImage(files: FileItem[], onProgress: ProgressFn, options: ToolOptions) {
  const o = expect(options, "image-mono");
  return redraw(files, onProgress, { gray: "grey", bw: "black-white", dither: "dots" }[o.style], null, (c) => blackAndWhite(c, o));
}

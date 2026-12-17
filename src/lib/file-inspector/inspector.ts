import { checkFiles } from "@/lib/file-tools/check";
import { createFileItems } from "@/lib/job";

type Format = {
  name: string;
  mime: string;
  extensions?: string;
};

const signatures: [signature: string, name: string, mime: string, extensions: string][] = [
  ["\x89PNG\r\n\x1a\n", "PNG", "image/png", "png apng"],
  ["\xff\xd8\xff", "JPEG", "image/jpeg", "jpg jpeg jpe jfif"],
  ["GIF87a", "GIF", "image/gif", "gif"],
  ["GIF89a", "GIF", "image/gif", "gif"],
  ["II*\0", "TIFF", "image/tiff", "tif tiff dng cr2 nef arw"],
  ["MM\0*", "TIFF", "image/tiff", "tif tiff dng nef"],
  ["\0\0\x01\0", "ICO", "image/x-icon", "ico"],
  ["8BPS", "Photoshop", "image/vnd.adobe.photoshop", "psd psb"],
  ["%PDF-", "PDF", "application/pdf", "pdf"],
  ["{\\rtf", "RTF", "application/rtf", "rtf"],
  ["PK\x03\x04", "ZIP", "application/zip", "zip zipx jar apk epub docx xlsx pptx odt ods odp docm xlsm pptm cbz kmz"],
  ["PK\x05\x06", "ZIP", "application/zip", "zip"],
  ["\x1f\x8b\x08", "Gzip", "application/gzip", "gz gzip tgz svgz"],
  ["7z\xbc\xaf\x27\x1c", "7-Zip", "application/x-7z-compressed", "7z"],
  ["Rar!\x1a\x07", "RAR", "application/vnd.rar", "rar cbr"],
  ["OggS", "Ogg", "application/ogg", "ogg oga ogv opus"],
  ["ID3", "MP3", "audio/mpeg", "mp3"],
  ["fLaC", "FLAC", "audio/flac", "flac"],
  ["\x7fELF", "ELF", "application/x-elf", "elf so o"],
  ["\0asm", "WebAssembly", "application/wasm", "wasm"],
  ["wOFF", "WOFF", "font/woff", "woff"],
  ["wOF2", "WOFF2", "font/woff2", "woff2"],
];

function detect(bytes: Uint8Array): Format | undefined {
  const prefix = String.fromCharCode(...bytes.subarray(0, 16));
  const match = signatures.find(([magic]) => prefix.startsWith(magic));
  if (match) {
    const [, name, mime, extensions] = match;
    return { name, mime, extensions };
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (prefix.startsWith("BM") && bytes.length >= 18 && [12, 40, 52, 56, 64, 108, 124].includes(view.getUint32(14, true)))
    return { name: "BMP", mime: "image/bmp", extensions: "bmp dib" };
  if (prefix.startsWith("MZ") && bytes.length >= 64) {
    const offset = view.getUint32(60, true);
    if (offset + 4 <= bytes.length && view.getUint32(offset) === 0x50450000)
      return { name: "Windows executable", mime: "application/vnd.microsoft.portable-executable", extensions: "exe dll sys scr" };
  }
  if (prefix.startsWith("RIFF")) {
    switch (prefix.slice(8, 12)) {
      case "WEBP": return { name: "WebP", mime: "image/webp", extensions: "webp" };
      case "WAVE": return { name: "WAV", mime: "audio/wav", extensions: "wav wave" };
      case "AVI ": return { name: "AVI", mime: "video/x-msvideo", extensions: "avi" };
    }
  }
  if (prefix.slice(4, 8) === "ftyp") {
    const brand = prefix.slice(8, 12);
    if (/^avi[fs]/.test(brand)) return { name: "AVIF", mime: "image/avif", extensions: "avif avifs" };
    if (/^(heic|heix|hevc|hevx|mif1|msf1)$/.test(brand))
      return { name: "HEIF", mime: "image/heif", extensions: "heic heif hif" };
    if (brand === "qt  ") return { name: "QuickTime", mime: "video/quicktime", extensions: "mov qt" };
    if (brand === "M4A ") return { name: "M4A", mime: "audio/mp4", extensions: "m4a" };
    return { name: "MP4", mime: "video/mp4", extensions: "mp4 m4v m4a 3gp 3g2" };
  }
}

function dimensions(name: string, bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const size = (w: number, h: number) => w && h ? `${w} × ${h} px` : undefined;
  if (name === "PNG" && bytes.length >= 24)
    return size(view.getUint32(16), view.getUint32(20));
  if (name === "GIF" && bytes.length >= 10)
    return size(view.getUint16(6, true), view.getUint16(8, true));
  if (name === "BMP" && bytes.length >= 22 && view.getUint32(14, true) === 12)
    return size(view.getUint16(18, true), view.getUint16(20, true));
  if (name === "BMP" && bytes.length >= 26 && view.getUint32(14, true) >= 40)
    return size(view.getUint32(18, true), Math.abs(view.getInt32(22, true)));
  if (name === "WebP" && bytes.length >= 30) {
    switch (String.fromCharCode(...bytes.subarray(12, 16))) {
      case "VP8X": return size(1 + (view.getUint32(24, true) & 0xffffff), 1 + (view.getUint32(26, true) >>> 8));
      case "VP8L": return size(1 + (view.getUint16(21, true) & 0x3fff), 1 + ((view.getUint32(21, true) >>> 14) & 0x3fff));
      case "VP8 ": return size(view.getUint16(26, true) & 0x3fff, view.getUint16(28, true) & 0x3fff);
    }
  }
  if (name === "JPEG") {
    for (let i = 2; i + 8 < bytes.length && bytes[i] === 0xff;) {
      const marker = bytes[i + 1];
      if (marker === 0xff) { i++; continue; }
      if (marker === 0xda || marker === 0xd9) break;
      const length = view.getUint16(i + 2);
      if (length < 2) break;
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker))
        return size(view.getUint16(i + 7), view.getUint16(i + 5));
      i += 2 + length;
    }
  }
}

function hexPreview(bytes: Uint8Array) {
  const lines = [];
  for (let i = 0; i < Math.min(512, bytes.length); i += 16) {
    const row = bytes.subarray(i, i + 16);
    const hex = Array.from(row, b => b.toString(16).padStart(2, "0")).join(" ");
    const ascii = Array.from(row, b => b >= 32 && b <= 126 ? String.fromCharCode(b) : ".").join("");
    lines.push(`${i.toString(16).padStart(4, "0")}  ${hex.padEnd(47)}  ${ascii}`);
  }
  return lines.join("\n");
}

export async function inspectFile(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 256 * 1024).arrayBuffer());
  const extension = /.+\.(\w+)$/.exec(file.name)?.[1]?.toLowerCase();
  let format = detect(bytes);
  const details: Record<string, string> = {};
  if (format) {
    const pixels = dimensions(format.name, bytes);
    if (pixels) details.Dimensions = pixels;
    if (format.name === "PDF") {
      const version = /^%PDF-(\d\.\d)/.exec(new TextDecoder().decode(bytes.subarray(0, 8)));
      if (version) details["PDF version"] = version[1];
    }
  } else if (bytes.length) {
    const partial = file.size > bytes.length;
    const text = new TextDecoder().decode(bytes, { stream: partial });
    if (!/[\uFFFD]|\p{Cc}/u.test(text.replace(/[\r\n\t]/g, ""))) {
      format = { name: "UTF-8 text", mime: "text/plain" };
      details[partial ? "Lines in first 256 KB" : "Lines"] =
        String(text.split(/\r\n?|\n/).length - Number(/[\r\n]$/.test(text)));
    }
  }
  const mismatch = extension && format?.extensions && !format.extensions.split(" ").includes(extension)
    ? `Extension mismatch. This file ends in .${extension}, but its signature indicates ${format.name}.`
    : undefined;
  return { format, mismatch, details, hex: hexPreview(bytes) };
}

export async function fileHash(file: File, signal: AbortSignal, progress: (percent: number) => void) {
  const [result] = await checkFiles("file-hash", createFileItems([file]), ratio => {
    signal.throwIfAborted();
    progress(Math.floor(ratio * 100));
  });
  return result.previewText!;
}

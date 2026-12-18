const formats = [
  ["png", "image/png", "\x89PNG\r\n\x1a\n"],
  ["jpg", "image/jpeg", "\xff\xd8\xff"],
  ["gif", "image/gif", "GIF8"],
  ["bmp", "image/bmp", "BM"],
  ["ico", "image/x-icon", "\0\0\x01\0"],
];

export function decodeImage(text: string) {
  const input = text.trim().replace(/^data:image\/[\w.+-]+;base64,/i, "").replace(/\s/g, "");
  if (input.length > 14_000_000) throw Error("Use up to 14 million Base64 characters.");
  let binary: string;
  try {
    binary = atob(input.replaceAll("-", "+").replaceAll("_", "/"));
  } catch {
    throw Error("Paste raw Base64 or a complete image data URI.");
  }
  const format = binary.startsWith("RIFF") && binary.slice(8, 12) === "WEBP" ? ["webp", "image/webp"]
    : /^ftypavi[fs]/.test(binary.slice(4, 12)) ? ["avif", "image/avif"]
    : formats.find(([, , signature]) => binary.startsWith(signature));
  if (!format) throw Error("Use PNG, JPEG, GIF, WebP, AVIF, BMP or ICO data.");
  const [ext, type] = format;
  return { ext, blob: new Blob([Uint8Array.from(binary, c => c.charCodeAt(0))], { type }) };
}

const TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
  bmp: "image/bmp",
  svg: "image/svg+xml",
  ico: "image/x-icon",
};

export async function dataUriOf(file: File): Promise<string> {
  const ext = file.name.toLowerCase().split(".").pop() ?? "";
  const type = file.type || TYPES[ext] || "application/octet-stream";
  const bytes = new Uint8Array(await file.arrayBuffer());
  // btoa takes a binary string; build it in slices so a big picture does not overflow the call stack.
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${type};base64,${btoa(binary)}`;
}

const size = (n: number) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

export function dataUriReport(name: string, bytes: number, uri: string): string {
  const alt = name.replace(/\.[^.]+$/, "").replace(/"/g, "");
  return [
    `${name}: ${size(bytes)} file, ${uri.length.toLocaleString("en-US")} characters as text.`,
    "",
    "Data URI:",
    uri,
    "",
    "CSS:",
    `background-image: url("${uri}");`,
    "",
    "HTML:",
    `<img src="${uri}" alt="${alt}">`,
    "",
  ].join("\n");
}

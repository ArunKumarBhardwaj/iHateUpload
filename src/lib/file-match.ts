import { TOOLS, type ToolDefinition, type ToolId } from "@/lib/tools";

// Same rules as an `<input accept>`: extensions, exact types, `type/*`; `*/*` takes anything.
export function acceptsFile(
  accept: string,
  file: { name: string; type: string },
): boolean {
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return accept
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean)
    .some((rule) => {
      if (rule === "*/*") return true;
      if (rule.startsWith(".")) return name.endsWith(rule);
      if (rule.endsWith("/*")) return type.startsWith(rule.slice(0, -1));
      return type === rule;
    });
}

/**
 * What people most often want for each kind of file, first. Anything else
 * that accepts the file follows in catalog order.
 */
const FIRST_CHOICES: ToolId[] = [
  "compress-pdf",
  "merge-pdf",
  "alternate-mix",
  "edit-pdf",
  "sign-pdf",
  "annotate-pdf",
  "organize-pdf",
  "pdf-to-jpg",
  "pdf-to-word",
  "pdf-to-pptx",
  "pdf-to-html",
  "pdf-to-markdown",
  "pdf-to-epub",
  "split-pdf",
  "heic-to-jpg",
  "heic-to-pdf",
  "compress-image",
  "image-to-pdf",
  "tiff-to-pdf",
  "compress-to-size",
  "resize-image",
  "crop-image",
  "word-to-pdf",
  "excel-to-pdf",
  "pptx-to-pdf",
  "epub-to-pdf",
  "compress-video",
  "trim-video",
  "video-to-mp3",
  "convert-video",
  "convert-audio",
  "trim-audio",
  "extract-zip",
  "extract-rar",
  "decrypt-file",
];

/** Tools that can take every one of these files, best guesses first. */
export function toolsForFiles(
  files: readonly { name: string; type: string }[],
): ToolDefinition[] {
  if (files.length === 0) return [];
  const fits = TOOLS.filter(
    (tool) =>
      (tool.multiple || files.length === 1) &&
      files.every((file) => acceptsFile(tool.accept, file)),
  );
  const rank = (tool: ToolDefinition) => {
    // Two or more PDFs almost always means "make them one". Merge takes pictures too,
    // but pictures alone want Image to PDF.
    if (tool.id === "merge-pdf") {
      if (!files.some((file) => acceptsFile("application/pdf,.pdf", file))) return FIRST_CHOICES.length;
      if (files.length > 1) return -1;
    }
    if (files.length > 1 && tool.id === "batch-image-studio") return -1;
    const index = FIRST_CHOICES.indexOf(tool.id);
    return index === -1 ? FIRST_CHOICES.length : index;
  };
  return fits
    .map((tool, order) => ({ tool, order }))
    .sort((a, b) => rank(a.tool) - rank(b.tool) || a.order - b.order)
    .map(({ tool }) => tool);
}

/**
 * A dropped file skips the `<input accept>` filter, so the workspace sorts
 * what it can use from what it cannot before anything reaches a tool.
 */
export function splitByAccept<T extends { name: string; type: string }>(
  accept: string,
  files: readonly T[],
): { kept: T[]; skipped: T[] } {
  const kept: T[] = [];
  const skipped: T[] = [];
  for (const file of files) {
    (acceptsFile(accept, file) ? kept : skipped).push(file);
  }
  return { kept, skipped };
}

/**
 * Where to send files this tool turned away: pictures dropped on a PDF tool
 * almost always mean "make a PDF from these".
 */
export function betterToolFor(
  tool: ToolDefinition,
  skipped: readonly { name: string; type: string }[],
): ToolDefinition | undefined {
  if (skipped.length === 0) return undefined;
  const options = toolsForFiles(skipped).filter((other) => other.id !== tool.id);
  if (tool.kind === "pdf") {
    const toPdf = options.find((other) => other.id === "image-to-pdf");
    if (toPdf) return toPdf;
  }
  return options[0];
}

import { getTool, type ToolDefinition, type ToolId } from "@/lib/tools";

export const CONTINUE_MAP: Partial<Record<ToolId, ToolId[]>> = {
  "merge-pdf": ["compress-pdf", "protect-pdf", "rotate-pdf", "organize-pdf"],
  "compress-pdf": ["protect-pdf", "pdf-to-jpg"],
  "protect-pdf": ["unlock-pdf"],
  "unlock-pdf": ["compress-pdf", "merge-pdf", "organize-pdf"],
  "rotate-pdf": ["compress-pdf", "protect-pdf", "merge-pdf"],
  "organize-pdf": [
    "extract-pages",
    "compress-pdf",
    "protect-pdf",
    "merge-pdf",
    "split-pdf",
  ],
  "extract-pages": ["compress-pdf", "protect-pdf", "merge-pdf"],
  "image-to-pdf": ["compress-pdf", "protect-pdf", "merge-pdf"],
  "png-to-pdf": ["compress-pdf", "protect-pdf", "merge-pdf"],
  "annotate-pdf": ["flatten-pdf", "protect-pdf", "compress-pdf"],
  "create-pdf": ["sign-pdf", "protect-pdf", "compress-pdf"],
  "sign-pdf": ["flatten-pdf", "protect-pdf", "compress-pdf"],
  "fill-pdf-form": ["sign-pdf", "protect-pdf", "compress-pdf"],
  "edit-pdf": ["compress-pdf", "protect-pdf", "edit-pdf"],
  "crop-pdf": ["compress-pdf", "protect-pdf"],
  "redact-pdf": ["pdf-privacy-check", "strip-metadata", "protect-pdf"],
  "pdf-privacy-check": ["redact-pdf", "protect-pdf", "compress-pdf"],
  "extract-images": ["compress-image", "resize-image", "image-to-pdf"],
  "header-footer": ["flatten-pdf", "compress-pdf"],
  "reverse-pages": ["compress-pdf", "organize-pdf"],
  // A ZIP is not a PDF, so there is nothing to continue with.
  "pdf-to-zip": [],
  "pdf-to-pdfa": ["protect-pdf", "compress-pdf"],
  "alternate-mix": ["compress-pdf", "organize-pdf", "protect-pdf"],
  "delete-blank": ["compress-pdf", "merge-pdf"],
  "insert-blank": ["compress-pdf", "page-numbers"],
  "invert-pdf": ["compress-pdf", "pdf-to-jpg"],
  "n-up": ["compress-pdf", "pdf-to-jpg"],
  "page-size": ["compress-pdf", "pdf-to-jpg"],
  "pdf-to-png": ["compress-image", "resize-image"],
  "watermark-pdf": ["flatten-pdf", "protect-pdf"],
  "page-numbers": ["flatten-pdf", "compress-pdf"],
  "flatten-pdf": ["protect-pdf", "compress-pdf"],
  "repair-pdf": ["compress-pdf", "organize-pdf", "pdf-to-word"],
  "pdf-to-pptx": ["pptx-to-pdf"],
  "pdf-to-html": ["html-to-pdf"],
  "pdf-to-markdown": ["markdown-to-pdf"],
  "pdf-to-epub": ["epub-to-pdf"],
  "epub-to-pdf": ["compress-pdf", "n-up", "protect-pdf"],
  "translate-pdf": ["compress-pdf", "pdf-to-word"],
  "summarize-pdf": ["ask-pdf", "translate-pdf"],
  "ocr-pdf": ["extract-text", "compress-pdf", "protect-pdf"],
  "word-to-pdf": ["compress-pdf", "protect-pdf"],
  "excel-to-pdf": ["compress-pdf", "protect-pdf"],
  "pptx-to-pdf": ["compress-pdf", "protect-pdf"],
  "markdown-to-pdf": ["compress-pdf", "protect-pdf"],
  "csv-to-pdf": ["compress-pdf", "protect-pdf"],
  "html-to-pdf": ["compress-pdf", "protect-pdf"],
  "scan-to-pdf": ["compress-pdf", "ocr-pdf", "protect-pdf"],
  "strip-metadata": ["protect-pdf", "compress-pdf"],
  "edit-metadata": ["protect-pdf", "compress-pdf"],
  "bates-numbering": ["merge-pdf", "compress-pdf"],
  "heic-to-jpg": ["compress-image", "resize-image", "image-to-pdf"],
  "pdf-to-tiff": ["tiff-to-pdf"],
  "tiff-to-pdf": ["ocr-pdf", "compress-pdf", "merge-pdf"],
  "svg-to-pdf": ["merge-pdf", "protect-pdf", "pdf-to-png"],
  "gif-to-pdf": ["compress-pdf", "protect-pdf", "merge-pdf"],
  "bmp-to-pdf": ["compress-pdf", "protect-pdf", "merge-pdf"],
  "heic-to-pdf": ["compress-pdf", "protect-pdf", "merge-pdf"],
  "compress-image": ["resize-image", "crop-image", "image-to-pdf"],
  "resize-image": ["compress-image", "crop-image", "image-to-pdf"],
  "pdf-to-jpg": ["compress-image", "resize-image"],
  "webp-to-jpg": ["compress-image", "resize-image", "image-to-pdf"],
  "png-to-jpg": ["compress-image", "resize-image", "image-to-pdf"],
  "jpg-to-png": ["compress-image", "resize-image", "image-to-pdf"],
  "jpg-to-webp": ["compress-image", "resize-image", "image-to-pdf"],
  "photo-editor": ["compress-image", "watermark-image", "resize-image"],
  "screenshot-studio": ["compress-image", "redact-image", "social-image"],
  "crop-image": ["compress-image", "rotate-image", "image-to-pdf"],
  "rotate-image": ["crop-image", "compress-image", "image-to-pdf"],
  "batch-image-studio": ["image-to-pdf", "watermark-image"],
  "compress-to-size": ["image-to-pdf", "resize-image"],
  "split-pdf": ["merge-pdf", "compress-pdf"],
  "remove-photo-metadata": ["compress-image", "resize-image", "image-to-pdf"],
  "redact-image": ["remove-photo-metadata", "compress-image", "image-to-pdf"],
  "watermark-image": ["compress-image", "social-image", "image-to-pdf"],
  "join-images": ["compress-image", "resize-image", "image-to-pdf"],
  "split-image": ["compress-image", "make-gif"],
  "remove-white-background": ["crop-image", "favicon-generator", "png-to-webp"],
  "black-white-image": ["compress-image", "image-to-pdf"],
  "round-image": ["resize-image", "png-to-webp"],
  "social-image": ["compress-image", "watermark-image"],
  "convert-image": ["compress-image", "resize-image", "image-to-pdf"],
  "webp-to-png": ["remove-white-background", "resize-image", "image-to-pdf"],
  "png-to-webp": ["resize-image", "convert-image"],
  "avif-to-jpg": ["compress-image", "resize-image", "image-to-pdf"],
  "svg-to-png": ["favicon-generator", "png-to-webp", "image-to-pdf"],
  "image-to-svg": ["svg-to-png", "svg-to-pdf", "favicon-generator"],
  "delete-pages": ["compress-pdf", "merge-pdf", "protect-pdf"],
  "pdf-booklet": ["compress-pdf"],
  "pdf-margins": ["page-numbers", "compress-pdf", "protect-pdf"],
  "pdf-to-webp": ["resize-image", "convert-image"],
  "text-to-pdf": ["merge-pdf", "compress-pdf", "protect-pdf"],
  "extract-attachments": ["merge-pdf", "compress-pdf", "compress-image"],
  "extract-rar": ["merge-pdf", "compress-pdf", "compress-image", "image-to-pdf"],
  "extract-zip": ["merge-pdf", "compress-pdf", "compress-image", "image-to-pdf"],
  "decrypt-file": ["compress-pdf", "compress-image"],
  "audio-to-video": ["compress-video", "trim-video", "merge-video"],
  "gif-to-mp4": ["compress-video", "trim-video", "change-video-speed"],
  "compress-gif": ["gif-to-mp4", "make-gif"],
  "resize-gif": ["compress-gif", "gif-to-mp4"],
  "gif-speed": ["compress-gif", "gif-to-mp4"],
  "reverse-gif": ["gif-speed", "compress-gif", "gif-to-mp4"],
  "crop-gif": ["compress-gif", "resize-gif", "gif-to-mp4"],
  "rotate-gif": ["compress-gif", "resize-gif", "gif-to-mp4"],
  "split-gif": ["make-gif", "image-to-pdf", "compress-image"],
  "trim-video": ["compress-video", "video-to-gif", "mute-video", "video-to-mp3"],
  "compress-video": ["trim-video", "mute-video"],
  "convert-video": ["compress-video", "trim-video"],
  "mute-video": ["add-audio-to-video", "trim-video", "compress-video", "video-to-gif"],
  "watermark-video": ["compress-video", "trim-video", "add-audio-to-video"],
  "add-audio-to-video": ["compress-video", "trim-video", "merge-video"],
  "add-subtitles-to-video": ["compress-video", "trim-video", "add-audio-to-video"],
  "merge-video": ["compress-video", "trim-video", "video-to-mp3"],
  "crop-video": ["trim-video", "compress-video"],
  "resize-video": ["trim-video", "mute-video"],
  "rotate-video": ["trim-video", "compress-video"],
  "change-video-speed": ["trim-video", "compress-video"],
  "video-to-images": ["make-gif", "join-images", "image-to-pdf"],
  "video-to-mp3": ["trim-audio", "change-audio-volume", "remove-silence"],
  "convert-audio": ["trim-audio", "change-audio-volume", "join-audio"],
  "trim-audio": ["change-audio-volume", "join-audio"],
  "join-audio": ["change-audio-volume", "trim-audio"],
  "change-audio-volume": ["trim-audio", "join-audio"],
  "change-audio-speed": ["trim-audio", "change-audio-volume"],
  "remove-silence": ["change-audio-volume", "change-audio-speed"],
  "reverse-audio": ["trim-audio"],
};

export function resultKinds(results: { type: string }[]): {
  pdf: boolean;
  image: boolean;
  media: boolean;
} {
  let pdf = false;
  let image = false;
  let media = false;
  for (const result of results) {
    if (result.type === "application/pdf") pdf = true;
    if (result.type.startsWith("image/")) image = true;
    if (/^(video|audio)\//.test(result.type)) media = true;
  }
  return { pdf, image, media };
}

/** Whether a tool can take results of these kinds: the rule the "Continue with" panel and workflows share. */
export function toolTakesKinds(
  tool: Pick<ToolDefinition, "kind">,
  kinds: { pdf: boolean; image: boolean; media?: boolean },
): boolean {
  if (tool.kind === "pdf") return kinds.pdf;
  if (tool.kind === "image") return kinds.image;
  if (tool.kind === "media") return Boolean(kinds.media);
  return false;
}

export function continueToolsFor(
  from: ToolId,
  results: { type: string }[],
): ToolDefinition[] {
  const ids = CONTINUE_MAP[from] ?? [];
  const kinds = resultKinds(results);

  return ids
    .map((id) => getTool(id))
    .filter((tool): tool is ToolDefinition => tool !== undefined)
    .filter((tool) => toolTakesKinds(tool, kinds));
}

import { OLD_GROUP_IDS } from "./tool-groups";
import { knownTools } from "./tool-areas";
import { searchTools } from "./tool-search";
import type { ToolDefinition, ToolId } from "./tools";

export type FolderId = "pdf" | "images" | "media" | "files" | "utilities" | "text";
export type FolderGroup = { id: string; title: string; tools: ToolDefinition[] };
export type Folder = { id: FolderId; title: string; sections: FolderGroup[]; tools: ToolDefinition[] };

const group = (id: string, title: string, ...tools: ToolId[]): FolderGroup => ({ id, title, tools: knownTools(tools) });
const folder = (id: FolderId, title: string, sections: FolderGroup[]): Folder => ({ id, title, sections, tools: sections.flatMap((section) => section.tools) });

/**
 * How people browse: a kind of file, then a job, then the tool. Each job is short enough to read at a
 * glance, with the tools people reach for most at the top.
 */
export const folders: Folder[] = [
  folder("pdf", "PDF", [
    group("organize", "Merge & compress", "merge-pdf", "compress-pdf", "split-pdf", "organize-pdf", "extract-pages", "delete-pages", "rotate-pdf", "pdf-studio", "reverse-pages", "alternate-mix", "insert-blank", "delete-blank", "n-up", "pdf-booklet"),
    group("edit", "Edit & sign", "edit-pdf", "sign-pdf", "fill-pdf-form", "annotate-pdf", "watermark-pdf", "page-numbers", "crop-pdf", "header-footer", "page-size", "pdf-margins", "bates-numbering"),
    group("from-pdf", "Convert from PDF", "pdf-to-word", "pdf-to-jpg", "pdf-to-excel", "pdf-to-pptx", "pdf-to-png", "extract-images", "pdf-to-markdown", "pdf-to-html", "pdf-to-epub", "pdf-to-webp", "pdf-to-tiff", "pdf-to-pdfa", "pdf-to-zip", "extract-attachments"),
    group("to-pdf", "Convert to PDF", "image-to-pdf", "word-to-pdf", "excel-to-pdf", "pptx-to-pdf", "scan-to-pdf", "create-pdf", "heic-to-pdf", "png-to-pdf", "html-to-pdf", "markdown-to-pdf", "text-to-pdf", "csv-to-pdf", "epub-to-pdf", "svg-to-pdf", "tiff-to-pdf", "gif-to-pdf", "bmp-to-pdf"),
    group("security", "Passwords & privacy", "protect-pdf", "unlock-pdf", "redact-pdf", "change-pdf-password", "pdf-privacy-check", "strip-metadata", "edit-metadata", "flatten-pdf"),
    group("read", "Read & repair", "ocr-pdf", "extract-text", "compare-pdfs", "ask-pdf", "translate-pdf", "summarize-pdf", "repair-pdf", "pdf-info", "invert-pdf"),
  ]),
  folder("images", "Images", [
    group("image-edit", "Edit & resize", "photo-editor", "compress-image", "resize-image", "crop-image", "compress-to-size", "rotate-image", "image-upscaler", "batch-image-studio", "watermark-image", "round-image", "black-white-image"),
    group("convert-image", "Convert images", "convert-image", "heic-to-jpg", "png-to-jpg", "jpg-to-png", "webp-to-jpg", "webp-to-png", "jpg-to-webp", "png-to-webp", "avif-to-jpg", "svg-to-png", "image-to-svg", "favicon-generator"),
    group("image-forms", "Forms & social media", "exam-photo", "passport-photo", "social-image", "social-image-maker", "collage-maker", "join-images", "split-image", "screenshot-studio"),
    group("image-clean", "Background & privacy", "background-remover", "remove-white-background", "redact-image", "remove-photo-metadata"),
    group("image-read", "Read text & codes", "image-to-text", "image-to-excel", "read-qr-code", "read-barcode", "image-palette", "image-to-base64", "base64-to-image"),
    group("gif", "GIFs", "make-gif", "compress-gif", "resize-gif", "crop-gif", "gif-speed", "reverse-gif", "rotate-gif", "split-gif"),
    group("image-pdf", "Pictures to PDF", "image-to-pdf", "heic-to-pdf", "png-to-pdf", "tiff-to-pdf", "svg-to-pdf", "gif-to-pdf", "bmp-to-pdf"),
  ]),
  folder("media", "Video & audio", [
    group("video-edit", "Edit video", "compress-video", "trim-video", "merge-video", "crop-video", "resize-video", "rotate-video", "change-video-speed", "watermark-video"),
    group("video-convert", "Convert video", "convert-video", "video-to-mp3", "video-to-gif", "gif-to-mp4", "video-to-images", "audio-to-video"),
    group("video-sound", "Sound & subtitles", "add-subtitles-to-video", "add-audio-to-video", "mute-video", "srt-to-vtt", "vtt-to-srt"),
    group("audio", "Audio", "trim-audio", "convert-audio", "join-audio", "change-audio-volume", "change-audio-speed", "remove-silence", "reverse-audio"),
  ]),
  folder("files", "Files & data", [
    group("zip", "ZIP & archives", "extract-zip", "create-zip", "extract-rar"),
    group("file-check", "Lock & check files", "encrypt-file", "decrypt-file", "file-compare", "duplicate-files", "file-inspector", "file-checksum"),
    group("data", "Spreadsheets & data", "csv-to-excel", "excel-to-csv", "merge-excel", "merge-csv", "split-csv", "csv-to-json", "json-to-csv", "json-to-excel", "excel-to-json", "yaml-to-json", "json-to-yaml", "xml-to-json", "json-to-xml"),
  ]),
  folder("utilities", "Everyday tools", [
    group("papers", "Resumes & invoices", "resume-builder", "invoice-generator", "receipt-generator", "signature-generator"),
    group("codes", "Codes & passwords", "qr-generator", "barcode-generator", "password-generator"),
    group("colors", "Tables & colors", "csv-studio", "color-picker", "gradient-generator"),
  ]),
  folder("text", "Code & text", [
    group("writing", "Writing", "markdown-editor", "word-counter", "text-case-converter", "diff-checker"),
    group("code", "Code", "json-formatter", "base64-converter", "jwt-decoder", "regex-tester"),
  ]),
];

/** Groups that were split or renamed, so old links to them still land. */
const MOVED: Record<string, string> = { compress: "organize", image: "image-edit", video: "video-edit" };

/** The folder and group an address like /tools#security means, old names included. */
export function folderForHash(hash: string): { folder: FolderId; group?: string } | undefined {
  const known = OLD_GROUP_IDS[hash] ?? hash;
  const id = MOVED[known] ?? known;
  if (folders.some((item) => item.id === id)) return { folder: id as FolderId };
  const found = folders.find((item) => item.sections.some((section) => section.id === id));
  return found && { folder: found.id, group: id };
}

export function filterFolder(tools: readonly ToolDefinition[], query: string) {
  if (!query.trim()) return tools;
  return searchTools(query).filter(tool => tools.includes(tool));
}

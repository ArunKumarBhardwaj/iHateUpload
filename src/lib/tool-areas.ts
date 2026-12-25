import { TOOL_GROUPS } from "@/lib/tool-groups";
import { TOOLS, type ToolDefinition, type ToolId } from "@/lib/tools";

const byId = new Map<ToolId, ToolDefinition>(TOOLS.map((tool) => [tool.id, tool]));

/** What people reach for most, for the search box and links between tools. */
export const POPULAR: ToolId[] = [
  "merge-pdf",
  "compress-pdf",
  "split-pdf",
  "pdf-to-word",
  "word-to-pdf",
  "edit-pdf",
  "sign-pdf",
  "photo-editor",
  "pdf-to-jpg",
  "image-to-pdf",
  "screenshot-studio",
  "compress-image",
  "heic-to-jpg",
  "compress-video",
  "video-to-mp3",
  "extract-zip",
];

export const knownTools = (ids: readonly ToolId[]) => ids.flatMap((id) => byId.get(id) ?? []);

const shortcuts: Partial<Record<ToolId, ToolId[]>> = {
  "batch-image-studio": ["convert-image", "resize-image", "compress-image"],
  "compress-image": ["batch-image-studio"],
  "resize-image": ["batch-image-studio"],
  "convert-image": ["batch-image-studio"],
  "resume-builder": ["create-pdf", "word-to-pdf", "compress-pdf"],
  "create-pdf": ["resume-builder"],
  "word-to-pdf": ["resume-builder"],
  "image-to-text": ["image-to-excel", "ocr-pdf", "extract-text"],
  "image-to-excel": ["image-to-text", "pdf-to-excel", "csv-studio"],
  "ocr-pdf": ["image-to-text"],
  "extract-text": ["image-to-text"],
  "pdf-to-excel": ["image-to-excel"],
  "signature-generator": ["sign-pdf", "exam-photo"],
  "sign-pdf": ["signature-generator"],
  "gif-to-mp4": ["video-to-gif", "compress-gif", "compress-video", "trim-video", "make-gif"],
  "video-to-gif": ["compress-gif", "gif-to-mp4"],
  "compress-gif": ["resize-gif", "gif-to-mp4", "gif-speed", "video-to-gif", "make-gif"],
  "resize-gif": ["compress-gif", "gif-speed", "reverse-gif", "split-gif", "resize-image"],
  "gif-speed": ["reverse-gif", "resize-gif", "compress-gif", "gif-to-mp4", "change-video-speed"],
  "reverse-gif": ["gif-speed", "resize-gif", "compress-gif", "split-gif", "reverse-audio"],
  "crop-gif": ["resize-gif", "rotate-gif", "compress-gif", "crop-image", "crop-video"],
  "rotate-gif": ["resize-gif", "reverse-gif", "compress-gif", "rotate-image", "rotate-video"],
  "split-gif": ["make-gif", "resize-gif", "video-to-images", "compress-gif", "split-image"],
  "image-to-base64": ["base64-to-image"],
  "base64-converter": ["base64-to-image", "image-to-base64"],
  "jwt-decoder": ["base64-converter", "json-formatter", "base64-to-image"],
  "video-to-mp3": ["audio-to-video", "trim-audio", "convert-audio"],
  "join-audio": ["trim-audio", "audio-to-video"],
  "split-csv": ["merge-csv", "csv-studio", "csv-to-json", "csv-to-excel"],
  "merge-csv": ["split-csv", "csv-studio", "csv-to-json", "csv-to-excel"],
  "audio-to-video": ["video-to-mp3", "trim-audio", "compress-video", "merge-video"],
  "add-audio-to-video": ["mute-video", "trim-audio", "audio-to-video", "video-to-mp3", "compress-video"],
  "watermark-video": ["watermark-image", "add-subtitles-to-video", "compress-video", "trim-video", "crop-video"],
  "add-subtitles-to-video": ["vtt-to-srt", "srt-to-vtt", "trim-video", "compress-video", "add-audio-to-video"],
};

/** The list from just after `id`, wrapping round, so tools late in a long list get their turn. */
function after(ids: readonly ToolId[], id: ToolId): ToolId[] {
  const at = ids.indexOf(id);
  return [...ids.slice(at + 1), ...ids.slice(0, Math.max(at, 0))];
}

/** Tools for the same kind of file: hand-picked ones, then its neighbours in the same group, then the rest. */
export function relatedTools(tool: ToolDefinition, limit: number): ToolDefinition[] {
  const mates = after(TOOL_GROUPS.find((group) => group.tools.includes(tool.id))?.tools ?? [], tool.id);
  const rest = after(TOOLS.map((t) => t.id), tool.id);
  const same = (t: ToolDefinition) => t.kind === tool.kind;
  const near = knownTools(mates);
  const ordered = [...knownTools(shortcuts[tool.id] ?? []), ...near.filter(same), ...near, ...knownTools(rest).filter(same)];
  return [...new Set(ordered)].slice(0, limit);
}

/** What a tool page links to: its related tools, then the ones people of that kind reach for most. */
export function pageLinks(tool: ToolDefinition): ToolDefinition[] {
  const related = relatedTools(tool, 8);
  const popular = knownTools(POPULAR).filter((t) => t.kind === tool.kind && t !== tool && !related.includes(t));
  return [...related, ...popular.slice(0, 4)];
}

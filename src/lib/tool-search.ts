/** Finds tools by what people type: part of a name, a format, or another word for the same job. */
import { TOOL_GROUPS } from "@/lib/tool-groups";
import { TOOLS, type ToolDefinition } from "@/lib/tools";

const SAME: Record<string, string[]> = {
  bulk: ["batch"], cv: ["resume"], photos: ["image"], images: ["image"],
  shrink: ["compress"], reduce: ["compress"], smaller: ["compress"], size: ["compress", "size"], mb: ["compress"], kb: ["compress"],
  combine: ["merge", "join"], join: ["join", "merge"], cut: ["split", "trim", "crop"], separate: ["split"],
  jpeg: ["jpg"], photo: ["image", "jpg"], picture: ["image"], pic: ["image"], iphone: ["heic"],
  doc: ["word"], docx: ["word"], xls: ["excel"], xlsx: ["excel"], spreadsheet: ["excel"], ppt: ["powerpoint"], pptx: ["powerpoint"], slides: ["powerpoint"],
  txt: ["text"], md: ["markdown"], tif: ["tiff"], ebook: ["epub"], book: ["epub", "booklet"], kindle: ["epub"],
  lock: ["protect", "password", "encrypt"], encrypt: ["protect", "encrypt"], decrypt: ["unlock", "decrypt"],
  signature: ["sign"], esign: ["sign"], blackout: ["redact", "hide"], censor: ["redact", "hide"], hide: ["redact", "hide"],
  highlight: ["annotate"], draw: ["annotate"], comment: ["annotate"], markup: ["annotate"], pen: ["annotate"],
  write: ["create"], blank: ["create", "blank"], new: ["create"], type: ["create", "edit"],
  scanned: ["ocr", "scan"], searchable: ["ocr"], recognize: ["ocr"], recognise: ["ocr"], camera: ["scan"],
  exif: ["metadata"], gps: ["metadata"], fix: ["repair"], broken: ["repair"], corrupt: ["repair"],
  turn: ["rotate"], flip: ["rotate"], reorder: ["organize"], rearrange: ["organize"], remove: ["delete", "remove"],
  song: ["audio", "mp3"], music: ["audio", "mp3"], sound: ["audio", "mp3"], voice: ["audio"], movie: ["video"], mp4: ["video"], clip: ["trim"],
  passport: ["exam"], chat: ["ask"], rar: ["zip"], mute: ["mute"], background: ["background"],
};
const NOISE = new Set(["to", "a", "an", "the", "my", "from", "into", "in", "of", "for", "and", "convert", "converter", "file", "files", "online", "free", "tool", "how", "make"]);

const words = (text: string) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").split(/[^a-z0-9]+/).filter(Boolean);

const INDEX = TOOLS.map((tool, order) => {
  const group = TOOL_GROUPS.find((g) => g.tools.includes(tool.id));
  return { tool, order, title: words(tool.title), rest: words(`${tool.shortTitle} ${tool.description} ${group?.title} ${group?.description}`), name: words(tool.title).join(" ") };
});

/** How well one typed word fits: whole title word, start of one, another word for it, then the description. */
function wordScore(word: string, entry: (typeof INDEX)[number]): number {
  if (entry.title.includes(word)) return 10;
  if (entry.title.some((t) => t.startsWith(word))) return 7;
  if (SAME[word]?.some((other) => entry.title.includes(other))) return 6;
  if (entry.rest.some((t) => t.startsWith(word))) return 2;
  return 0;
}

export function searchTools(query: string, limit = Infinity): ToolDefinition[] {
  const typed = words(query.replace(/\bunzip\b/gi, "extract zip"));
  const useful = typed.filter((w) => !NOISE.has(w));
  const wanted = useful.length ? useful : typed;
  if (!wanted.length) return [];
  const phrase = typed.join(" ");
  return INDEX.flatMap((entry) => {
    const scores = wanted.map((word) => wordScore(word, entry));
    if (scores.some((s) => s === 0)) return [];
    let score = scores.reduce((a, b) => a + b, 0) / wanted.length;
    if (entry.name === phrase) score += 20;
    else if (entry.name.startsWith(phrase)) score += 8;
    // "jpg to pdf" and "pdf to jpg" hold the same words; the order says which one is meant.
    const at = wanted.map((w) => entry.title.findIndex((t) => t.startsWith(w) || SAME[w]?.includes(t)));
    if (at.every((x, i) => x >= 0 && (i === 0 || x > at[i - 1]))) score += 4;
    // Of two equal fits, the one whose name says least else is the plainer answer.
    score -= entry.title.length * 0.2;
    return [{ tool: entry.tool, score, order: entry.order }];
  })
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, limit)
    .map((hit) => hit.tool);
}

/** SRT and WebVTT subtitles: read either, write either. Times are kept to the millisecond. */

export type Cue = { start: number; end: number; text: string };

const TIME = String.raw`(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})`;
const TIMING = new RegExp(String.raw`^\s*${TIME}\s*-->\s*${TIME}`);

const ms = (h: string | undefined, m: string, s: string, frac: string) =>
  ((Number(h ?? 0) * 60 + Number(m)) * 60 + Number(s)) * 1000 + Number(frac.padEnd(3, "0"));

/** Every cue in an SRT or VTT file, in file order. Headers, notes and style blocks are skipped. */
export function readCues(text: string): Cue[] {
  const lines = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n");
  const cues: Cue[] = [];
  for (let i = 0; i < lines.length; i++) {
    const t = TIMING.exec(lines[i]);
    if (!t) continue;
    const body: string[] = [];
    // The text runs to the next blank line, or to the next timing line if a blank one is missing.
    while (i + 1 < lines.length && lines[i + 1].trim() !== "" && !TIMING.test(lines[i + 1])) body.push(lines[++i]);
    // A cue number right before the next timing line belongs to that cue, not this one.
    if (i + 1 < lines.length && TIMING.test(lines[i + 1]) && body.length > 0 && /^\d+$/.test(body[body.length - 1].trim())) body.pop();
    cues.push({ start: ms(t[1], t[2], t[3], t[4]), end: ms(t[5], t[6], t[7], t[8]), text: body.join("\n") });
  }
  if (cues.length === 0) throw new Error("has no subtitles in it. Each one needs a time line like 00:00:01,000 --> 00:00:04,000.");
  return cues;
}

function stamp(total: number, sep: "," | ".") {
  const t = Math.max(0, Math.round(total));
  const h = Math.floor(t / 3_600_000);
  const m = Math.floor(t / 60_000) % 60;
  const s = Math.floor(t / 1000) % 60;
  const pad = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)}${sep}${pad(t % 1000, 3)}`;
}

/** VTT has markup SRT players show as raw text: voices, classes, inline times, ruby. */
export function plainForSrt(text: string): string {
  return text
    .replace(/<v(?:\.[^\s>]*)?\s+([^>]+)>/g, "$1: ")
    .replace(/<\/?(?:c|v|lang|ruby|rt)(?:[.\s][^>]*)?>/g, "")
    .replace(/<\d{1,2}:\d{2}(?::\d{2})?\.\d{3}>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, "\u00a0");
}

/** A bare `-->` or `<` that is not a tag would end a VTT cue early or open a tag. */
function safeForVtt(text: string): string {
  return text
    .replace(/&(?![a-z]+;|#\d+;)/gi, "&amp;")
    .replace(/<(?!\/?(?:b|i|u|font)\b)/g, "&lt;")
    .replace(/-->/g, "--&gt;");
}

export function writeSrt(cues: Cue[]): string {
  return cues
    .map((c, i) => `${i + 1}\r\n${stamp(c.start, ",")} --> ${stamp(c.end, ",")}\r\n${plainForSrt(c.text).replace(/\n/g, "\r\n")}\r\n`)
    .join("\r\n");
}

export function writeVtt(cues: Cue[]): string {
  return `WEBVTT\n\n${cues.map((c) => `${stamp(c.start, ".")} --> ${stamp(c.end, ".")}\n${safeForVtt(c.text)}\n`).join("\n")}`;
}

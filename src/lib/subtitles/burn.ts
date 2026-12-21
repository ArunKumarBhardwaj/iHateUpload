/** Subtitles drawn into video frames: which cues show when, and where their lines go. */
import type { Cue } from "./subtitles";

export type BurnStyle = {
  size: "small" | "medium" | "large";
  place: "bottom" | "top";
  look: "outline" | "box";
};

/** Subtitle files come in UTF-8, UTF-16 or, from older tools, Windows-1252. */
export function subtitleText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** The words a viewer should see: tags, styling codes and entities are not shown on screen. */
export function plainLines(text: string): string[] {
  const plain = text
    .replace(/<v(?:\.[^\s>]*)?\s+([^>]+)>/g, "$1: ")
    .replace(/<[^>]*>/g, "")
    .replace(/\{\\[^}]*\}/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, "\u00a0")
    .replace(/&amp;/g, "&");
  return plain
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}

/** Lines on screen at a time in milliseconds. Cues that overlap stack, the earliest lowest. */
export function linesAt(cues: Cue[], ms: number): string[] {
  return cues
    .filter((c) => c.start <= ms && ms < c.end)
    .sort((a, b) => a.start - b.start)
    .flatMap((c) => plainLines(c.text));
}

const SPLIT = /(\s+)/;

/** Breaks one line to fit `max`, at spaces where it can and between letters where it must. */
export function wrap(line: string, max: number, measure: (text: string) => number): string[] {
  const out: string[] = [];
  let current = "";
  const push = () => {
    if (current.trim()) out.push(current.trim());
    current = "";
  };
  for (const token of line.split(SPLIT)) {
    if (!token) continue;
    if (measure(current + token) <= max) {
      current += token;
      continue;
    }
    if (/^\s+$/.test(token)) {
      push();
      continue;
    }
    push();
    if (measure(token) <= max) {
      current = token;
      continue;
    }
    // A word wider than the picture, or a language written without spaces.
    for (const ch of Array.from(token)) {
      if (current && measure(current + ch) > max) push();
      current += ch;
    }
  }
  push();
  return out;
}

const SIZE = { small: 0.045, medium: 0.055, large: 0.07 };

/** Text size and spacing for a frame, scaled by its shorter side so tall phone videos read the same. */
export function metrics(width: number, height: number, style: BurnStyle) {
  const font = Math.max(12, Math.round(Math.min(width, height) * SIZE[style.size]));
  return {
    font,
    lineHeight: Math.round(font * 1.3),
    maxWidth: Math.floor(width * 0.9),
    margin: Math.round(height * 0.06),
    pad: Math.round(font * 0.3),
  };
}

export type Placed = { text: string; x: number; y: number };

/** Each line's centre point and text baseline, kept clear of the frame's edge. */
export function placeLines(lines: string[], width: number, height: number, style: BurnStyle, measure: (text: string) => number) {
  const m = metrics(width, height, style);
  const rows = lines.flatMap((l) => wrap(l, m.maxWidth, measure));
  const block = rows.length * m.lineHeight;
  const top = style.place === "top" ? m.margin : height - m.margin - block;
  // The baseline sits about four fifths down each row, which centres capitals and descenders.
  const placed: Placed[] = rows.map((text, i) => ({ text, x: width / 2, y: top + i * m.lineHeight + Math.round(m.lineHeight * 0.78) }));
  return { ...m, rows: placed, top, block };
}

/** Cues that show while the video plays, and how many start after it ends. */
export function fitToVideo(cues: Cue[], seconds: number) {
  const endMs = seconds * 1000;
  const shown = cues.filter((c) => c.start < endMs && c.end > c.start && plainLines(c.text).length > 0);
  const late = cues.filter((c) => c.start >= endMs).length;
  return { shown, late };
}

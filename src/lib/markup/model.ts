/**
 * Marks people put on a PDF page. Every position is in points on the page as it is shown
 * (top-left origin, turned pages already turned), so the screen and the saved file agree.
 */
export type MarkupKind = "highlight" | "underline" | "strike" | "pen" | "line" | "arrow" | "rect" | "ellipse" | "text" | "note";
export type Point = { x: number; y: number };
export type Box = { x: number; y: number; w: number; h: number };

export type Markup = {
  id: string;
  pageIndex: number;
  kind: MarkupKind;
  /** #rrggbb */
  color: string;
  /** Line width for pen and shapes, letter size for text, in points. */
  size: number;
  /** Pen: the stroke. Shapes: two opposite corners. Text and note: the top-left corner. */
  points: Point[];
  /** Highlight, underline, strike: one box per line of words. */
  boxes: Box[];
  /** The comment, or for text the words themselves. */
  text: string;
};

export type MarkupOptions = {
  kind: "markup";
  marks: Markup[];
  author: string;
  /** Comments stay editable in other readers; flat becomes part of the page. */
  output: "comments" | "flat";
};

export const TEXT_MARKS: readonly MarkupKind[] = ["highlight", "underline", "strike"];
export const SHAPES: readonly MarkupKind[] = ["line", "arrow", "rect", "ellipse"];
export const NOTE_SIZE = 20;
export const TEXT_LINE = 1.2;

export function markupReady(mark: Markup): boolean {
  if (TEXT_MARKS.includes(mark.kind)) return mark.boxes.length > 0;
  if (mark.kind === "text" || mark.kind === "note") return mark.text.trim().length > 0;
  if (mark.kind === "pen") return mark.points.length > 0;
  const [a, b] = mark.points;
  return Boolean(a && b) && Math.hypot(a.x - b.x, a.y - b.y) > 3;
}

/** The box around a mark, without its line width. */
export function markupBounds(mark: Markup): Box {
  if (mark.kind === "note") return { ...mark.points[0], w: NOTE_SIZE, h: NOTE_SIZE };
  if (mark.kind === "text") {
    const lines = mark.text.split("\n");
    const longest = Math.max(1, ...lines.map((line) => line.length));
    return { ...mark.points[0], w: longest * mark.size * 0.55, h: lines.length * mark.size * TEXT_LINE };
  }
  const xs = [...mark.points.map((p) => p.x), ...mark.boxes.flatMap((b) => [b.x, b.x + b.w])];
  const ys = [...mark.points.map((p) => p.y), ...mark.boxes.flatMap((b) => [b.y, b.y + b.h])];
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

export function moveMarkup(mark: Markup, dx: number, dy: number): Markup {
  const shift = <T extends Point>(p: T): T => ({ ...p, x: p.x + dx, y: p.y + dy });
  return { ...mark, points: mark.points.map(shift), boxes: mark.boxes.map(shift) };
}

/** The two barbs of an arrow that ends at b. */
export function arrowHead(a: Point, b: Point, width: number): [Point, Point] {
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const length = Math.max(8, width * 4);
  const barb = (turn: number) => ({ x: b.x - length * Math.cos(angle + turn), y: b.y - length * Math.sin(angle + turn) });
  return [barb(0.5), barb(-0.5)];
}

/** One word as it sits on the page, in reading order. */
export type Word = Box;

/** Where the words of a text item are. `measure` gives the width of text in any unit; only shares matter. */
export function splitWords(text: string, box: Box, measure: (text: string) => number): Word[] {
  const total = measure(text) || 1;
  return [...text.matchAll(/\S+/g)].map((match) => ({
    x: box.x + (measure(text.slice(0, match.index)) / total) * box.w,
    y: box.y,
    w: (measure(match[0]) / total) * box.w,
    h: box.h,
  }));
}

function nearest(words: Word[], p: Point): { index: number; distance: number } {
  let best = { index: -1, distance: Infinity };
  words.forEach((word, index) => {
    const dx = Math.max(word.x - p.x, 0, p.x - word.x - word.w);
    const dy = Math.max(word.y - p.y, 0, p.y - word.y - word.h);
    // Being on the right line matters more than being near along it.
    const distance = Math.hypot(dx, dy * 3);
    if (distance < best.distance) best = { index, distance };
  });
  return best;
}

/** Is there a word close enough to the point to start marking text there? */
export const nearWord = (words: Word[], p: Point) => nearest(words, p).distance < 14;

/** The words from one point to another in reading order, joined into one box per line. */
export function selectWords(words: Word[], from: Point, to: Point): Box[] {
  const a = nearest(words, from).index;
  const b = nearest(words, to).index;
  if (a < 0 || b < 0) return [];
  const lines: Box[] = [];
  for (const word of words.slice(Math.min(a, b), Math.max(a, b) + 1)) {
    const line = lines[lines.length - 1];
    const overlap = line ? Math.min(line.y + line.h, word.y + word.h) - Math.max(line.y, word.y) : 0;
    const gap = line ? word.x - (line.x + line.w) : 0;
    if (line && overlap > Math.min(line.h, word.h) * 0.5 && gap > -2 && gap < Math.max(line.h, word.h) * 3) {
      const bottom = Math.max(line.y + line.h, word.y + word.h);
      line.y = Math.min(line.y, word.y);
      line.h = bottom - line.y;
      line.w = Math.max(line.w, word.x + word.w - line.x);
    } else {
      lines.push({ ...word });
    }
  }
  return lines;
}

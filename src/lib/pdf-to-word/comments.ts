import type { PDFPageProxy } from "pdfjs-dist";

import { pdfDate } from "./annotations";
import { cutFrag } from "./links";
import type { Frag, Line } from "./lines";
import type { DocComment } from "./model";

type Box = { x0: number; x1: number; top: number; bottom: number };

/** A mark someone left on the page: what it does to the text under it, and the comment it carries. */
export type PageNote = {
  id: number;
  boxes: Box[];
  /** How the mark changes the text: its colour behind it, or a line. */
  look?: Pick<Frag, "highlight" | "underline" | "strike">;
  /** The mark is around or on the words it is about, rather than an icon beside them. */
  onText: boolean;
  comment?: DocComment;
};

type RawAnnotation = {
  id: string;
  subtype?: string;
  rect?: number[];
  quadPoints?: ArrayLike<number> | null;
  color?: ArrayLike<number> | null;
  contentsObj?: { str?: string };
  titleObj?: { str?: string };
  creationDate?: string | null;
  modificationDate?: string | null;
  inReplyTo?: string;
  replyType?: string;
  state?: string;
};

const NOT_NOTES = new Set(["Link", "Widget", "Popup", "PrinterMark", "TrapNet", "Watermark", "Screen", "3D", "RichMedia"]);
const ON_TEXT = new Set(["Highlight", "Underline", "Squiggly", "StrikeOut", "Square", "Circle", "Redact"]);

const hex = (color: ArrayLike<number> | null | undefined) =>
  color && color.length >= 3
    ? Array.from(color)
        .slice(0, 3)
        .map((v) => Math.round(v).toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase()
    : "FFFF00";

/** The comments and text marks of a page. `nextId` numbers them across the whole document. */
export async function readNotes(page: PDFPageProxy, nextId: () => number): Promise<PageNote[]> {
  const [a, b, c, d, e, f] = page.getViewport({ scale: 1 }).transform;
  const box = (points: [number, number][]): Box => {
    const xs = points.map(([x, y]) => a * x + c * y + e);
    const ys = points.map(([x, y]) => b * x + d * y + f);
    return { x0: Math.min(...xs), x1: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
  };
  const raw = ((await page.getAnnotations({ intent: "display" })) as RawAnnotation[]).filter(
    // A reviewer's "Accepted" is stored as a note of its own; it says nothing to carry over.
    (n) => n.subtype && !NOT_NOTES.has(n.subtype) && Array.isArray(n.rect) && !n.state,
  );
  const byPdfId = new Map<string, PageNote>();
  const out: PageNote[] = [];
  for (const n of raw) {
    const quads: Box[] = [];
    const q = n.quadPoints ?? [];
    for (let i = 0; i + 7 < q.length; i += 8) {
      quads.push(box([0, 2, 4, 6].map((k) => [q[i + k], q[i + k + 1]] as [number, number])));
    }
    const [x0, y0, x1, y1] = n.rect!;
    const text = (n.contentsObj?.str ?? "").replace(/\r\n?/g, "\n").trim();
    const look =
      n.subtype === "Highlight"
        ? { highlight: hex(n.color) }
        : n.subtype === "Underline" || n.subtype === "Squiggly"
          ? { underline: true }
          : n.subtype === "StrikeOut"
            ? { strike: true }
            : undefined;
    if (!text && !look) continue;
    const id = nextId();
    const note: PageNote = {
      id,
      boxes: quads.length ? quads : [box([[x0, y0], [x1, y1]])],
      look,
      onText: ON_TEXT.has(n.subtype!),
      comment: text
        ? {
            id,
            author: n.titleObj?.str?.trim() || "PDF comment",
            date: pdfDate(n.creationDate ?? undefined) ?? pdfDate(n.modificationDate ?? undefined),
            text,
          }
        : undefined,
    };
    byPdfId.set(n.id, note);
    out.push(note);
  }
  for (const n of raw) {
    const note = byPdfId.get(n.id);
    const parent = n.inReplyTo && n.replyType !== "Group" ? byPdfId.get(n.inReplyTo) : undefined;
    if (!note?.comment || !parent || parent === note) continue;
    // Word threads hang off a comment, so a reply to a mark without words stands on its own.
    if (parent.comment) note.comment.replyTo = parent.id;
    note.boxes = parent.boxes;
    note.onText = parent.onText;
  }
  return out;
}

/** Marks the text under each note. Whatever finds no text is placed later, beside the nearest paragraph. */
export function applyNotes(lines: Line[], notes: PageNote[] | undefined): void {
  for (const note of notes ?? []) {
    if (!note.onText) continue;
    for (const box of note.boxes) {
      for (const line of lines) {
        if (line.baseline < box.top - 1 || line.baseline > box.bottom + 1) continue;
        if (line.x1 <= box.x0 || line.x0 >= box.x1) continue;
        line.frags = line.frags.flatMap((frag) =>
          frag.x1 <= box.x0 + 0.5 || frag.x0 >= box.x1 - 0.5
            ? [frag]
            : cutFrag(frag, box.x0, box.x1, {
                ...note.look,
                ...(note.comment ? { comments: [...(frag.comments ?? []), note.id] } : {}),
              }),
        );
      }
    }
  }
}

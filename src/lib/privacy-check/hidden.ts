/**
 * Finds text that can be copied out of a page but not seen on it. The page is drawn, then the spot
 * where each letter should be is looked at: a letter always leaves a mark, so a flat spot means
 * something covers it. This catches black boxes, white patches, white-on-white text, pictures laid
 * on top and switched-off layers without having to know which of them it was.
 */
export type TextPiece = { str: string; dir: string; width: number; transform: number[]; fontFamily: string; vertical: boolean };
export type Pixels = { data: ArrayLike<number>; width: number; height: number };
export type HiddenText = { text: string; where: "dark" | "blank" | "outside" };
type Matrix = number[];

/** A cover saved as JPEG is not perfectly flat. */
const FLAT = 16;
/** Fewer letters than this in a row could be a gap that happens to line up. */
const MIN_LETTERS = 3;
const LETTER = /[\p{L}\p{N}]/u;
/** How much of each side of a letter's guessed box is left out of the look. */
const INSET = 0.25;

const at = (m: Matrix, x: number, y: number): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

/** The brightness of a flat spot, or null when something is drawn there or the spot is too small to tell. */
function flatSpot(px: Pixels, corner: [number, number], along: [number, number], up: [number, number]): number | null {
  const cols = Math.ceil(Math.hypot(...along));
  const rows = Math.ceil(Math.hypot(...up));
  if (cols < 2 || rows < 2) return null;
  const low = [255, 255, 255];
  const high = [0, 0, 0];
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const x = Math.floor(corner[0] + (along[0] * c) / cols + (up[0] * r) / rows);
      const y = Math.floor(corner[1] + (along[1] * c) / cols + (up[1] * r) / rows);
      if (x < 0 || y < 0 || x >= px.width || y >= px.height) continue;
      const i = (y * px.width + x) * 4;
      for (let k = 0; k < 3; k++) {
        const v = px.data[i + k];
        if (v < low[k]) low[k] = v;
        if (v > high[k]) high[k] = v;
        if (high[k] - low[k] > FLAT) return null;
      }
    }
  }
  return (high[0] + high[1] + high[2]) / 3;
}

export function findHiddenText(
  pieces: TextPiece[],
  /** Page units to pixels. */
  view: Matrix,
  px: Pixels,
  measure: (text: string, fontFamily: string) => number,
): HiddenText[] {
  const out: HiddenText[] = [];
  let run = "";
  let letters = 0;
  let where: HiddenText["where"] | null = null;
  const close = () => {
    const text = run.replace(/\s+/g, " ").replace(/[\s,;:.]+$/, "");
    if (where && letters >= MIN_LETTERS) out.push({ text, where });
    run = "";
    letters = 0;
    where = null;
  };
  let lastY = NaN;

  for (const piece of pieces) {
    const { transform: t, str } = piece;
    if (!str) continue;
    const size = Math.hypot(t[2], t[3]);
    const length = Math.hypot(t[0], t[1]);
    if (piece.vertical || !size || !length || !(piece.width > 0)) continue;
    const y = at(view, t[4], t[5])[1];
    if (run && Math.abs(y - lastY) > 1) run += " ";
    lastY = y;

    const chars = [...str];
    const widths = chars.map((c) => Math.max(0.01, measure(c, piece.fontFamily)));
    const unit = piece.width / widths.reduce((a, b) => a + b, 0);
    const dir = [t[0] / length, t[1] / length];
    let before = 0;
    chars.forEach((char, i) => {
      const w = widths[i] * unit;
      const left = piece.dir === "rtl" ? piece.width - before - w : before;
      before += w;
      // Marks and spaces can be blank on purpose, so they neither start nor end a run.
      if (!LETTER.test(char)) {
        if (run) run += char;
        return;
      }
      const point = (a: number, u: number) =>
        at(view, t[4] + dir[0] * a + t[2] * u, t[5] + dir[1] * a + t[3] * u);
      const [cx, cy] = point(left + w / 2, 0.3);
      let seen: HiddenText["where"] | null = null;
      if (cx < 0 || cy < 0 || cx >= px.width || cy >= px.height) seen = "outside";
      else {
        // Every letter and digit marks the band between the baseline and the middle. Letter
        // positions come from a stand-in font (pdf.js only names a generic family), so they drift
        // along a line: the middle of the letter stays on it where its edges may not.
        const a = point(left + w * INSET, 0.1);
        const b = point(left + w * (1 - INSET), 0.1);
        const c = point(left + w * INSET, 0.5);
        const level = flatSpot(px, a, [b[0] - a[0], b[1] - a[1]], [c[0] - a[0], c[1] - a[1]]);
        if (level !== null) seen = level < 110 ? "dark" : "blank";
      }
      if (seen !== where) close();
      if (!seen) return;
      where = seen;
      run += char;
      letters++;
    });
  }
  close();
  return out;
}

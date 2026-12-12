/** Where a picture sits on its PDF page. Sizes are in points. */

export type PageChoice = "fit" | "a4" | "letter";
export type MarginChoice = "none" | "small" | "big";
export type PageSetup = { page: PageChoice; margin: MarginChoice };

const PAPER = { a4: [595.28, 841.89], letter: [612, 792] } as const;
const MM = 72 / 25.4;
const MARGIN = { none: 0, small: 10 * MM, big: 20 * MM };
/** PDF readers refuse pages past 200 inches. */
const MAX_PAGE = 14400;

export type Placed = {
  page: [width: number, height: number];
  box: { x: number; y: number; width: number; height: number };
};

export function placePicture(width: number, height: number, { page, margin }: PageSetup): Placed {
  const gap = MARGIN[margin];
  if (page === "fit") {
    const scale = Math.min(1, (MAX_PAGE - 2 * gap) / Math.max(width, height));
    const box = { x: gap, y: gap, width: width * scale, height: height * scale };
    return { page: [box.width + 2 * gap, box.height + 2 * gap], box };
  }
  const [short, long] = PAPER[page];
  const [w, h] = width > height ? [long, short] : [short, long];
  const scale = Math.min((w - 2 * gap) / width, (h - 2 * gap) / height);
  const box = { width: width * scale, height: height * scale };
  return { page: [w, h], box: { x: (w - box.width) / 2, y: (h - box.height) / 2, ...box } };
}

export type Matrix = [number, number, number, number, number, number];

/** Draws a stored picture the right way up, whatever its EXIF orientation says. */
export function uprightMatrix(orientation: number, { x, y, width: w, height: h }: Placed["box"]): Matrix {
  switch (orientation) {
    case 2: return [-w, 0, 0, h, x + w, y];
    case 3: return [-w, 0, 0, -h, x + w, y + h];
    case 4: return [w, 0, 0, -h, x, y + h];
    case 5: return [0, -h, -w, 0, x + w, y + h];
    case 6: return [0, -h, w, 0, x, y + h];
    case 7: return [0, h, w, 0, x, y];
    case 8: return [0, h, -w, 0, x + w, y];
    default: return [w, 0, 0, h, x, y];
  }
}

export const isSideways = (orientation: number) => orientation >= 5 && orientation <= 8;

/** A number the way PDF wants it: no exponent, no needless digits. */
export function num(n: number): string {
  if (Math.abs(n) < 1e-6) return "0";
  const text = Number(n.toPrecision(8)).toString();
  return text.includes("e") ? n.toFixed(6) : text;
}

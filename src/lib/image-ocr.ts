import type { TextItem } from "./pdf-to-word/lines";

export type Word = Pick<TextItem, "str" | "x" | "y" | "size" | "w">;

// Look for vertical bands of whitespace across all rows, leaving ordinary spaces intact.
export function columnBreaks(words: Word[]) {
  if (!words.length) return [];
  const sorted = [...words].sort((a,b) => a.x - b.x);
  const sizes = words.map(word => word.size).sort((a,b) => a-b);
  const gap = sizes[Math.floor(sizes.length / 2)] * 0.8;
  let right = sorted[0].x;
  const cuts: number[] = [];
  for (const word of sorted) {
    if (word.x - right > gap) cuts.push((right + word.x) / 2);
    right = Math.max(right, word.x + word.w);
  }
  return cuts;
}

export function cellsFromWords(words: Word[], cuts: number[]) {
  const lines: Word[][] = [];
  for (const word of [...words].sort((a,b) => a.y - b.y)) {
    const line = lines.at(-1);
    if (!line || word.y - line[0].y > Math.max(word.size, line[0].size) * 0.45) lines.push([word]);
    else line.push(word);
  }
  if (lines.length * (cuts.length + 1) > 15000) {
    throw Error("Too many cells for the editor. Crop to one table and try again.");
  }
  return lines.map(line => {
    const row: string[] = Array(cuts.length + 1).fill("");
    for (const word of line.sort((a,b) => a.x - b.x)) {
      const index = cuts.findIndex(cut => word.x + word.w / 2 < cut);
      const col = index < 0 ? cuts.length : index;
      row[col] = row[col] ? row[col] + " " + word.str : word.str;
    }
    return row;
  });
}

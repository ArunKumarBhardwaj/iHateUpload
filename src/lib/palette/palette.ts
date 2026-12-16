export type Swatch = { hex: string; rgb: [number, number, number]; share: number };
type Px = { data: ArrayLike<number>; width: number; height: number };
type Box = number[][];

/**
 * Median cut: keep splitting the box of colours with the widest spread at its median. Big pictures
 * are sampled on a grid of real pixels, not shrunk: shrinking blends neighbours into colours that
 * are not in the picture.
 */
export function paletteOf(px: Px, count: number, maxPixels = 40_000): Swatch[] {
  const colours: Box = [];
  const step = Math.max(1, Math.ceil(Math.sqrt((px.width * px.height) / maxPixels)));
  for (let y = 0; y < px.height; y += step) {
    for (let x = 0; x < px.width; x += step) {
      const i = (y * px.width + x) * 4;
      if (px.data[i + 3] < 128) continue; // see-through pixels are not part of the picture's colour
      colours.push([px.data[i], px.data[i + 1], px.data[i + 2]]);
    }
  }
  if (colours.length === 0) return [];
  const boxes: Box[] = [colours];
  while (boxes.length < count) {
    let pick = -1;
    let pickChannel = 0;
    let pickScore = 0;
    boxes.forEach((box, b) => {
      for (let c = 0; c < 3; c++) {
        let lo = 255;
        let hi = 0;
        for (const p of box) {
          if (p[c] < lo) lo = p[c];
          if (p[c] > hi) hi = p[c];
        }
        // Spread times size, so a big box of near-greys outranks a few odd pixels.
        const score = (hi - lo) * Math.sqrt(box.length);
        if (hi > lo && score > pickScore) {
          pick = b;
          pickChannel = c;
          pickScore = score;
        }
      }
    });
    if (pick < 0) break; // every box is one colour: there are no more to find
    const box = boxes[pick].sort((a, b) => a[pickChannel] - b[pickChannel]);
    let mid = box.length >> 1;
    // Keep equal values together, so one colour is never split across two swatches.
    while (mid < box.length && box[mid][pickChannel] === box[mid - 1][pickChannel]) mid++;
    if (mid === box.length) mid = box.length >> 1;
    while (mid > 0 && box[mid][pickChannel] === box[mid - 1][pickChannel]) mid--;
    boxes.splice(pick, 1, box.slice(0, mid), box.slice(mid));
  }
  return boxes
    .filter((box) => box.length > 0)
    .map((box) => {
      const sum = [0, 0, 0];
      for (const p of box) for (let c = 0; c < 3; c++) sum[c] += p[c];
      const rgb = sum.map((s) => Math.round(s / box.length)) as [number, number, number];
      return { rgb, hex: `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}`, share: box.length / colours.length };
    })
    .sort((a, b) => b.share - a.share);
}

export function paletteReport(name: string, swatches: Swatch[]): string {
  const lines = swatches.map(
    (s) => `${s.hex}  rgb(${s.rgb.join(", ")})  ${(s.share * 100).toFixed(1).padStart(5)}%`,
  );
  const css = swatches.map((s, i) => `  --colour-${i + 1}: ${s.hex};`);
  return [name, "", ...lines, "", "CSS:", ":root {", ...css, "}", ""].join("\n");
}

/** Dark text on light swatches, white on dark ones. */
export function labelColour([r, g, b]: [number, number, number]): string {
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#111111" : "#ffffff";
}

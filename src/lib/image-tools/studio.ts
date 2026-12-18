import { placeInFrame, SOCIAL_SIZES } from "./layout";
import type { ImageToolOptions } from "./settings";

type Photo = Extract<ImageToolOptions, { kind: "photo-editor" }>;
type Screenshot = Extract<ImageToolOptions, { kind: "screenshot-studio" }>;

export function photoCrop(w: number, h: number, crop: Photo["crop"]) {
  const ratio = { original: w / h, square: 1, wide: 16 / 9, portrait: 4 / 5 }[crop];
  const width = Math.max(1, Math.round(Math.min(w, h * ratio)));
  const height = Math.max(1, Math.round(Math.min(h, w / ratio)));
  return { x: Math.floor((w - width) / 2), y: Math.floor((h - height) / 2), width, height };
}

// Apply all adjustments in one pass, including in browsers without canvas filters.
export function adjustPhoto(data: Uint8ClampedArray, o: Photo, bounds?: { width: number; height: number; y: number }) {
  const saturation = o.saturation / 100;
  const contrast = o.contrast / 100;
  const gain = (o.brightness / 100) * contrast * 2 ** (o.exposure / 50);
  const offset = 128 * (1 - contrast);
  const fade = (o.fade ?? 0) / 250;
  const strength = (o.vignette ?? 0) / 100;
  const warmth = o.warmth * 0.5;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const lightness = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const tone = lightness / 255;
    const adjustment = o.shadows * (1 - tone) ** 2 + o.highlights * tone ** 2;
    const gray = lightness * (1 - saturation);
    let shade = 1;
    if (strength && bounds) {
      // Use full-image coordinates so adjacent 256-row strips meet seamlessly.
      const pixel = i / 4;
      const x = (2 * (pixel % bounds.width) + 1) / bounds.width - 1;
      const y = (2 * (bounds.y + Math.floor(pixel / bounds.width)) + 1) / bounds.height - 1;
      const distance = (x * x + y * y) / 2;
      shade -= strength * distance * (2 - distance);
    }
    const scale = (1 - fade) * shade;
    const base = ((gray * gain + adjustment + offset) * (1 - fade) + 128 * fade) * shade;
    data[i] = base + (r * saturation * gain + warmth) * scale;
    data[i + 1] = base + g * saturation * gain * scale;
    data[i + 2] = base + (b * saturation * gain - warmth) * scale;
  }
}

export function frameLayout(w: number, h: number, o: Screenshot) {
  const edge = Math.min(w, h);
  const pad = Math.round(edge * o.padding / 100);
  const bar = o.frame === "light" || o.frame === "dark" ? Math.round(edge * 0.08) : 0;
  const bezel = Math.round(edge * (o.frame === "phone" ? 0.042 : o.frame === "tablet" ? 0.055 : o.frame === "desktop" || o.frame === "laptop" ? 0.035 : 0));
  const overhang = o.frame === "laptop" ? Math.round(w * 0.065) : 0;
  const base = Math.round(edge * (o.frame === "desktop" ? 0.22 : o.frame === "laptop" ? 0.055 : 0));
  const radius = edge * o.radius / 100;
  const natural = {
    width: w + 2 * (pad + bezel + overhang),
    height: h + 2 * (pad + bezel) + bar + base,
  };
  const { width, height } = SOCIAL_SIZES.find(size => size.id === o.preset) ?? natural;
  const fit = placeInFrame(natural, { width, height }, "fit");
  return {
    width, height, x: fit.x, y: fit.y, scale: fit.width / natural.width,
    pad, bar, radius, bezel, overhang, base,
  };
}

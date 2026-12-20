/** Choices for Audio to Video that need no browser: which file is which, and the video's size. */

export type VideoShape = "picture" | "wide" | "square" | "tall";

/** Long side of the video. HD is what YouTube, WhatsApp and Instagram all take. */
export const LONG_SIDE = 1280;

const PICTURE = /\.(jpe?g|png|webp|avif|gif|bmp|heic|heif)$/i;
const isPicture = (f: { name: string; type: string }) => f.type.startsWith("image/") || PICTURE.test(f.name);

/** The one sound and the one picture, if any, among the added files. */
export function sortInputs(files: { name: string; type: string }[]): { sound: number; picture: number | null } {
  const pictures = files.flatMap((f, i) => (isPicture(f) ? [i] : []));
  const sounds = files.flatMap((f, i) => (isPicture(f) ? [] : [i]));
  if (sounds.length === 0) throw new Error("Add a song or other sound file. The picture goes with it.");
  if (sounds.length > 1) throw new Error("Add one sound at a time. To put songs together first, use Join Audio.");
  if (pictures.length > 1) throw new Error("Add one picture. It stays on screen for the whole video.");
  return { sound: sounds[0], picture: pictures[0] ?? null };
}

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

/** The video's size: a fixed shape, or the picture's own shape with its long side at LONG_SIDE. */
export function stageSize(shape: VideoShape, picture: { width: number; height: number } | null): { width: number; height: number } {
  if (shape === "square") return { width: 1080, height: 1080 };
  if (shape === "tall") return { width: 720, height: 1280 };
  if (shape === "wide" || !picture) return { width: 1280, height: 720 };
  const scale = LONG_SIDE / Math.max(picture.width, picture.height);
  return { width: even(picture.width * scale), height: even(picture.height * scale) };
}

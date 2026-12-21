/** Search engines show about 70 characters of a title, with the site name, and 160 of a description. */
export const TITLE_MAX = 70;
export const DESCRIPTION_MAX = 160;
/** Added to every page title by the root layout's title template. */
export const TITLE_SUFFIX = " | iHateUpload";

/** Cut text to `max` characters on a word boundary. */
export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:—-]+$/, "")}…`;
}

/** The first wording that fits, longest and most specific first; the last one is cut if none does. */
export function fit(max: number, ...wordings: string[]): string {
  return wordings.find((w) => w.length <= max) ?? clip(wordings[wordings.length - 1], max);
}

export const fitTitle = (...wordings: string[]) => fit(TITLE_MAX - TITLE_SUFFIX.length, ...wordings);
export const fitDescription = (...wordings: string[]) => fit(DESCRIPTION_MAX, ...wordings);

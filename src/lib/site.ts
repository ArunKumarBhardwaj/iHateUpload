export const SITE_ORIGIN = "https://www.ihateupload.com";

export function siteUrl(path = "/"): string {
  if (path === "" || path === "/") return `${SITE_ORIGIN}/`;
  const next = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_ORIGIN}${next}`;
}

/** The owner's Buy Me a Coffee page. Keep it a plain link: their widget would run outside code on our pages. */
export const COFFEE_URL = "https://buymeacoffee.com/arunbhardwaj";

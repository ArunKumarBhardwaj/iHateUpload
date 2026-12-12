/**
 * Pages kept for offline use. A page is saved with all the code it can ever load: the files its
 * HTML names, then the files those name, and so on. It only counts as saved once every one of
 * them is stored, so a saved page never opens half broken.
 */
import { NEEDS_META, needFiles } from "./needs";

export const PAGES = "ihateupload-pages-v1";
/** Posted to the service worker by each page once it has settled. */
export const SAVE_PAGE = "save-page";
const INDEX = "/__saved-pages.json";
const MAX_PAGES = 20;
const REFRESH_AFTER_MS = 24 * 60 * 60 * 1000;
const PARALLEL = 6;

export type SavedPage = { title: string; at: number; assets: string[] };
export type SavedIndex = {
  pages: Record<string, SavedPage>;
  /** What each code file names, so a stored file is read only once. */
  refs: Record<string, string[]>;
};

export type Store = {
  origin: string;
  code: Pick<Cache, "match" | "put" | "keys" | "delete">;
  pages: Pick<Cache, "match" | "put" | "delete">;
  fetch: (path: string) => Promise<Response>;
  now: () => number;
};

const BUILD = "/_next/static/";

/** Build files named in HTML, JavaScript or CSS, as paths on our origin. */
export function assetRefs(text: string, from: string, origin: string): string[] {
  const found = new Set<string>();
  for (const [match] of text.matchAll(/static\/[\w~.%/-]+\.(?:js|mjs|css|wasm|woff2)\b/g)) found.add(`/_next/${match}`);
  if (from.endsWith(".css")) {
    for (const [, url] of text.matchAll(/url\(\s*["']?([^"')]+)/g)) {
      const full = new URL(url, origin + from);
      if (full.origin === origin && full.pathname.startsWith(BUILD)) found.add(full.pathname);
    }
  }
  return [...found];
}

const attribute = (html: string, tag: RegExp, name: string) =>
  html.match(tag)?.[0].match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];

export function pageNeeds(html: string): string[] {
  const value = attribute(html, new RegExp(`<meta[^>]*name="${NEEDS_META}"[^>]*>`), "content");
  return value ? value.split(" ").filter(Boolean) : [];
}

export function pageTitle(html: string): string {
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "";
  return title.replace(/\s*\|\s*iHateUpload$/, "").replace(/\s*—\s*No Upload$/i, "").trim();
}

export async function readIndex(pages: Pick<Cache, "match">): Promise<SavedIndex> {
  const stored = await pages.match(INDEX);
  return stored ? ((await stored.json()) as SavedIndex) : { pages: {}, refs: {} };
}

async function keep(store: Store, path: string): Promise<Response> {
  const cached = await store.code.match(path);
  if (cached) return cached;
  const response = await store.fetch(path);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  await store.code.put(path, response.clone());
  return response;
}

/** Runs `work` over a list that may grow while it runs. */
async function pool<T>(items: T[], work: (item: T) => Promise<void>) {
  let next = 0;
  let busy = 0;
  await new Promise<void>((resolve, reject) => {
    const step = () => {
      if (next >= items.length && !busy) return resolve();
      while (busy < PARALLEL && next < items.length) {
        busy++;
        work(items[next++]).then(() => {
          busy--;
          step();
        }, reject);
      }
    };
    step();
  });
}

async function saveCode(store: Store, html: string, path: string, refs: SavedIndex["refs"]): Promise<string[]> {
  const assets = assetRefs(html, path, store.origin);
  const seen = new Set(assets);
  await pool(assets, async (asset) => {
    const response = await keep(store, asset);
    if (!/\.(?:js|mjs|css)$/.test(asset)) return;
    refs[asset] ??= assetRefs(await response.text(), asset, store.origin);
    for (const ref of refs[asset]) {
      if (seen.has(ref)) continue;
      seen.add(ref);
      assets.push(ref);
    }
  });
  return assets;
}

async function saveOne(store: Store, index: SavedIndex, path: string) {
  const response = await store.fetch(path);
  if (!response.ok || !response.headers.get("content-type")?.includes("text/html")) {
    if (response.status === 404 || response.status === 410) {
      delete index.pages[path];
      await store.pages.delete(path);
    }
    return;
  }
  const html = await response.text();
  const assets = await saveCode(store, html, path, index.refs);
  // Rebuilt rather than stored as it came: a redirected response may not answer a navigation.
  await store.pages.put(path, new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } }));
  index.pages[path] = { title: pageTitle(html) || path, at: store.now(), assets };
  await pool(needFiles(pageNeeds(html)), async (file) => void (await keep(store, file)));
}

async function tidy(store: Store, index: SavedIndex) {
  const byAge = Object.keys(index.pages).sort((a, b) => index.pages[b].at - index.pages[a].at);
  for (const path of byAge.slice(MAX_PAGES)) {
    delete index.pages[path];
    await store.pages.delete(path);
  }
  const wanted = new Set(Object.values(index.pages).flatMap((page) => page.assets));
  for (const request of await store.code.keys()) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith(BUILD) && !wanted.has(pathname)) await store.code.delete(request);
  }
  for (const path of Object.keys(index.refs)) if (!wanted.has(path)) delete index.refs[path];
}

/**
 * Saves the page, then brings pages saved more than a day ago up to date, so each visit moves
 * everything to the current release and the old release's files can go.
 */
export async function savePage(store: Store, path: string) {
  const index = await readIndex(store.pages);
  const record = () => store.pages.put(INDEX, Response.json(index));
  try {
    await saveOne(store, index, path);
    const stale = Object.keys(index.pages).filter((p) => p !== path && store.now() - index.pages[p].at > REFRESH_AFTER_MS);
    for (const other of stale) await saveOne(store, index, other);
    await tidy(store, index);
  } finally {
    await record();
  }
}

/** Shown for a page that was never opened on this device. */
export function offlinePage(index: SavedIndex): string {
  const links = Object.entries(index.pages)
    .sort((a, b) => b[1].at - a[1].at)
    .map(([path, page]) => `<li><a href="${path}">${page.title}</a></li>`)
    .join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>You are offline | iHateUpload</title><style>
body{margin:0;background:#f6f6f6;color:#111;font:16px/1.5 system-ui,sans-serif}main{max-width:34rem;margin:12vh auto;padding:0 1.25rem}
b span{color:#c8323f}h1{font-size:2rem;line-height:1.15;margin:1.5rem 0 .75rem}p{color:#555;margin:0 0 1.5rem}
ul{list-style:none;margin:0;padding:0;background:#fff;border-radius:1rem;overflow:hidden}li+li{border-top:1px solid #eee}
a{display:block;padding:.85rem 1.1rem;color:#111;text-decoration:none}a:hover,a:focus{background:#f0f0f0}
button{margin-top:1.25rem;border:0;border-radius:.75rem;background:#111;color:#fff;font:inherit;padding:.7rem 1.2rem;cursor:pointer}</style></head>
<body><main><b>iHate<span>Upload</span></b><h1>You are offline</h1><p>${
    links
      ? "This page has not been opened on this device yet. These are saved and work without internet:"
      : "No page is saved on this device yet. Open a tool once with internet and it will work without it after that."
  }</p>${links ? `<ul>${links}</ul>` : ""}<button onclick="location.reload()">Try again</button></main></body></html>`;
}

import { VERSIONED_ASSET } from "./wasm-assets";

export const CACHE = "ihateupload-static-v2";
export const IMMUTABLE = /\.(?:woff2?|png|svg|ico)$/;
/** Fetched fresh when online. The manifest is here so installed apps see new features like the share target. */
export const CODE = /\.(?:js|css|mjs|wasm|ttf|webmanifest)$/;

export type CachePolicy = "skip" | "network-first" | "cache-first";

export function cachePolicy(input: {
  method: string;
  mode: string;
  url: string;
  origin: string;
}): CachePolicy {
  if (input.method !== "GET") return "skip";
  const url = new URL(input.url);
  if (url.origin !== input.origin) return "skip";
  if (input.mode === "navigate") return "skip";
  if (VERSIONED_ASSET.test(url.pathname)) return "cache-first";
  if (CODE.test(url.pathname)) return "network-first";
  if (IMMUTABLE.test(url.pathname)) return "cache-first";
  return "skip";
}

/** Keeping a copy is a bonus: a full disk must not fail a request that worked. */
async function store(cache: Cache, request: Request, response: Response) {
  if (response.ok) await cache.put(request, response.clone()).catch(() => undefined);
  return response;
}

export async function networkFirst(request: Request): Promise<Response> {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    // A new release removes the old one's files; a tab still on the old one gets its saved copy.
    if (!response.ok) return (await cache.match(request)) ?? response;
    return await store(cache, request, response);
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    throw new Error("offline");
  }
}

export async function cacheFirst(request: Request): Promise<Response> {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  return store(cache, request, await fetch(request));
}

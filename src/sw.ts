/// <reference lib="webworker" />

import { offlinePage, PAGES, readIndex, SAVE_PAGE, savePage } from "./lib/offline/saved-pages";
import { receiveShare, SHARE_ACTION } from "./lib/share-inbox";
import { CACHE, cacheFirst, cachePolicy, networkFirst } from "./lib/sw-cache";

declare const self: ServiceWorkerGlobalScope;

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE && key !== PAGES)
            .map((key) => caches.delete(key)),
        ),
      )
      // Pages start downloading while this worker wakes up, so answering them costs no time.
      .then(() => self.registration.navigationPreload?.enable())
      .then(() => self.clients.claim()),
  );
});

/** One page at a time: saves share one index. */
let saving: Promise<void> = Promise.resolve();

self.addEventListener("message", (event) => {
  const data = event.data as { type?: string; path?: string } | null;
  if (data?.type !== SAVE_PAGE || typeof data.path !== "string") return;
  const { origin, pathname } = new URL(data.path, self.location.origin);
  if (origin !== self.location.origin) return;
  saving = saving
    .then(async () =>
      savePage(
        {
          origin,
          code: await caches.open(CACHE),
          pages: await caches.open(PAGES),
          fetch: (path) => fetch(path),
          now: Date.now,
        },
        pathname,
      ),
    )
    // Lost connection or full disk: the last complete copy stays, and the next visit tries again.
    .catch(() => undefined);
  event.waitUntil(saving);
});

async function openPage(event: FetchEvent): Promise<Response> {
  try {
    return ((await event.preloadResponse) as Response | undefined) ?? (await fetch(event.request));
  } catch {
    const pages = await caches.open(PAGES);
    const saved = await pages.match(new URL(event.request.url).pathname);
    if (saved) return saved;
    const html = offlinePage(await readIndex(pages));
    return new Response(html, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  // A file shared from another app: answered here, on the device. It never reaches the network.
  if (request.method === "POST" && new URL(request.url).pathname === SHARE_ACTION) {
    event.respondWith(receiveShare(request));
    return;
  }
  if (request.method === "GET" && request.mode === "navigate") {
    event.respondWith(openPage(event));
    return;
  }
  const policy = cachePolicy({
    method: request.method,
    mode: request.mode,
    url: request.url,
    origin: self.location.origin,
  });
  if (policy === "network-first") {
    event.respondWith(networkFirst(request));
    return;
  }
  if (policy === "cache-first") {
    event.respondWith(cacheFirst(request));
  }
});

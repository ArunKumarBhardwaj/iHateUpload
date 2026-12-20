(() => {
  // src/lib/wasm-assets.ts
  var TESSERACT_VERSION = "7.0.0";
  var TESSDATA_VERSION = "4.0.0_best_int";
  var PDFJS_VERSION = "6.2.108";
  var ZXING_VERSION = "3.1.9";
  var LIBARCHIVE_VERSION = "2.0.2";
  var SEVEN_ZIP_VERSION = "1.2.0";
  var TESSERACT_DIR = `/tesseract/${TESSERACT_VERSION}`;
  var TESSDATA_DIR = `/tessdata/${TESSDATA_VERSION}`;
  var PDFJS_DIR = `/pdfjs/${PDFJS_VERSION}`;
  var ZXING_DIR = `/zxing/${ZXING_VERSION}`;
  var ARCHIVE_DIR = `/libarchive/${LIBARCHIVE_VERSION}`;
  var SEVEN_ZIP_DIR = `/7z-wasm/${SEVEN_ZIP_VERSION}`;
  var VERSIONED_ASSET = /^\/(?:tesseract|tessdata|pdfjs|zxing|libarchive|7z-wasm)\//;

  // src/lib/offline/needs.ts
  var NEEDS_META = "offline-needs";
  var styles = (family) => ["Regular", "Bold", "Italic", "BoldItalic"].map((style) => `/fonts/${family}-${style}.ttf`);
  var noto = (script) => `/fonts/Noto${script}-Regular.ttf`;
  var FILES = {
    pdf: [
      "/pdf.worker.min.mjs",
      ...["openjpeg", "jbig2", "qcms_bg"].map((name) => `${PDFJS_DIR}/wasm/${name}.wasm`),
      ...["", "-Bold", "-Italic", "-BoldItalic"].map((s) => `${PDFJS_DIR}/standard_fonts/LiberationSans${s || "-Regular"}.ttf`),
      ...["Fixed", "FixedBold", "FixedItalic", "FixedBoldItalic", "Serif", "SerifBold", "SerifItalic", "SerifBoldItalic", "Symbol", "Dingbats"].map((name) => `${PDFJS_DIR}/standard_fonts/Foxit${name}.pfb`),
      `${PDFJS_DIR}/iccs/CGATS001Compat-v2-micro.icc`
    ],
    barcode: [`${ZXING_DIR}/zxing_reader.wasm`],
    archive: [`${ARCHIVE_DIR}/worker-bundle.js`, `${ARCHIVE_DIR}/libarchive.wasm`],
    "7z": [`${SEVEN_ZIP_DIR}/7zz.es6.js`, `${SEVEN_ZIP_DIR}/7zz.wasm`],
    compress: ["harfbuzz-subset", "mozjpeg_dec", "mozjpeg_enc", "squoosh_resize_bg"].map((name) => `/codecs/${name}.wasm`),
    documents: [
      ...["LiberationSans", "Carlito", "Caladea", "DejaVuCurrency"].flatMap(styles),
      ...["NaskhArabic", "SansBengali", "SansDevanagari", "SansGujarati", "SansGurmukhi", "SansKannada", "SansMalayalam", "SansMeeteiMayek", "SansOlChiki", "SansOriya", "SansTamil", "SansTelugu"].map(noto),
      "/fonts/NotoSansDevanagari-Bold.ttf",
      "/fonts/harfbuzz-1.6.3.wasm"
    ],
    form: ["/fonts/LiberationSans-Regular.ttf"]
  };
  var RELAXED_SIMD = [0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 15, 1, 13, 0, 65, 1, 253, 15, 65, 2, 253, 15, 253, 128, 2, 11];
  var SIMD = [0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11];
  function tesseractCore(valid = (bytes) => WebAssembly.validate(new Uint8Array(bytes))) {
    const name = valid(RELAXED_SIMD) ? "relaxedsimd-lstm" : valid(SIMD) ? "simd-lstm" : "lstm";
    return `${TESSERACT_DIR}/tesseract-core-${name}.wasm.js`;
  }
  function needFiles(needs) {
    const files = needs.flatMap((need) => {
      if (need === "ocr")
        return [`${TESSERACT_DIR}/worker.min.js`, tesseractCore(), `${TESSDATA_DIR}/eng.traineddata.gz`];
      return Object.hasOwn(FILES, need) ? FILES[need] : [];
    });
    return [...new Set(files)];
  }

  // src/lib/offline/saved-pages.ts
  var PAGES = "ihateupload-pages-v1";
  var SAVE_PAGE = "save-page";
  var INDEX = "/__saved-pages.json";
  var MAX_PAGES = 20;
  var REFRESH_AFTER_MS = 24 * 60 * 60 * 1000;
  var PARALLEL = 6;
  var BUILD = "/_next/static/";
  function assetRefs(text, from, origin) {
    const found = new Set;
    for (const [match] of text.matchAll(/static\/[\w~.%/-]+\.(?:js|mjs|css|wasm|woff2)\b/g))
      found.add(`/_next/${match}`);
    if (from.endsWith(".css")) {
      for (const [, url] of text.matchAll(/url\(\s*["']?([^"')]+)/g)) {
        const full = new URL(url, origin + from);
        if (full.origin === origin && full.pathname.startsWith(BUILD))
          found.add(full.pathname);
      }
    }
    return [...found];
  }
  var attribute = (html, tag, name) => html.match(tag)?.[0].match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
  function pageNeeds(html) {
    const value = attribute(html, new RegExp(`<meta[^>]*name="${NEEDS_META}"[^>]*>`), "content");
    return value ? value.split(" ").filter(Boolean) : [];
  }
  function pageTitle(html) {
    const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "";
    return title.replace(/\s*\|\s*iHateUpload$/, "").replace(/\s*—\s*No Upload$/i, "").trim();
  }
  async function readIndex(pages) {
    const stored = await pages.match(INDEX);
    return stored ? await stored.json() : { pages: {}, refs: {} };
  }
  async function keep(store, path) {
    const cached = await store.code.match(path);
    if (cached)
      return cached;
    const response = await store.fetch(path);
    if (!response.ok)
      throw new Error(`${path}: ${response.status}`);
    await store.code.put(path, response.clone());
    return response;
  }
  async function pool(items, work) {
    let next = 0;
    let busy = 0;
    await new Promise((resolve, reject) => {
      const step = () => {
        if (next >= items.length && !busy)
          return resolve();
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
  async function saveCode(store, html, path, refs) {
    const assets = assetRefs(html, path, store.origin);
    const seen = new Set(assets);
    await pool(assets, async (asset) => {
      const response = await keep(store, asset);
      if (!/\.(?:js|mjs|css)$/.test(asset))
        return;
      refs[asset] ??= assetRefs(await response.text(), asset, store.origin);
      for (const ref of refs[asset]) {
        if (seen.has(ref))
          continue;
        seen.add(ref);
        assets.push(ref);
      }
    });
    return assets;
  }
  async function saveOne(store, index, path) {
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
    await store.pages.put(path, new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } }));
    index.pages[path] = { title: pageTitle(html) || path, at: store.now(), assets };
    await pool(needFiles(pageNeeds(html)), async (file) => void await keep(store, file));
  }
  async function tidy(store, index) {
    const byAge = Object.keys(index.pages).sort((a, b) => index.pages[b].at - index.pages[a].at);
    for (const path of byAge.slice(MAX_PAGES)) {
      delete index.pages[path];
      await store.pages.delete(path);
    }
    const wanted = new Set(Object.values(index.pages).flatMap((page) => page.assets));
    for (const request of await store.code.keys()) {
      const { pathname } = new URL(request.url);
      if (pathname.startsWith(BUILD) && !wanted.has(pathname))
        await store.code.delete(request);
    }
    for (const path of Object.keys(index.refs))
      if (!wanted.has(path))
        delete index.refs[path];
  }
  async function savePage(store, path) {
    const index = await readIndex(store.pages);
    const record = () => store.pages.put(INDEX, Response.json(index));
    try {
      await saveOne(store, index, path);
      const stale = Object.keys(index.pages).filter((p) => p !== path && store.now() - index.pages[p].at > REFRESH_AFTER_MS);
      for (const other of stale)
        await saveOne(store, index, other);
      await tidy(store, index);
    } finally {
      await record();
    }
  }
  function offlinePage(index) {
    const links = Object.entries(index.pages).sort((a, b) => b[1].at - a[1].at).map(([path, page]) => `<li><a href="${path}">${page.title}</a></li>`).join("");
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>You are offline | iHateUpload</title><style>
body{margin:0;background:#f6f6f6;color:#111;font:16px/1.5 system-ui,sans-serif}main{max-width:34rem;margin:12vh auto;padding:0 1.25rem}
b span{color:#c8323f}h1{font-size:2rem;line-height:1.15;margin:1.5rem 0 .75rem}p{color:#555;margin:0 0 1.5rem}
ul{list-style:none;margin:0;padding:0;background:#fff;border-radius:1rem;overflow:hidden}li+li{border-top:1px solid #eee}
a{display:block;padding:.85rem 1.1rem;color:#111;text-decoration:none}a:hover,a:focus{background:#f0f0f0}
button{margin-top:1.25rem;border:0;border-radius:.75rem;background:#111;color:#fff;font:inherit;padding:.7rem 1.2rem;cursor:pointer}</style></head>
<body><main><b>iHate<span>Upload</span></b><h1>You are offline</h1><p>${links ? "This page has not been opened on this device yet. These are saved and work without internet:" : "No page is saved on this device yet. Open a tool once with internet and it will work without it after that."}</p>${links ? `<ul>${links}</ul>` : ""}<button onclick="location.reload()">Try again</button></main></body></html>`;
  }

  // src/lib/share-inbox.ts
  var SHARE_ACTION = "/share-target";
  var SHARE_FIELD = "files";
  var DB = "ihateupload-share";
  var STORE = "inbox";
  var MAX_AGE_MS = 24 * 60 * 60 * 1000;
  function sharedFiles(entries) {
    const out = [];
    for (const value of entries)
      if (typeof value !== "string" && value.size > 0)
        out.push(value);
    return out;
  }
  function open() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  function run(db, mode, work) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = work(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
    });
  }
  async function putShared(files, now = Date.now()) {
    const db = await open();
    try {
      const old = await run(db, "readonly", (s) => s.getAll());
      for (const e of old)
        if (now - e.at > MAX_AGE_MS)
          await run(db, "readwrite", (s) => s.delete(e.id));
      const id = `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      const entry = {
        id,
        at: now,
        files: files.map((f) => ({ name: f.name, type: f.type, lastModified: f.lastModified, data: f }))
      };
      await run(db, "readwrite", (s) => s.put(entry));
      return id;
    } finally {
      db.close();
    }
  }
  async function receiveShare(request) {
    try {
      const form = await request.formData();
      const files = sharedFiles(form.getAll(SHARE_FIELD));
      if (!files.length)
        return Response.redirect("/share?empty=1", 303);
      return Response.redirect(`/share?id=${encodeURIComponent(await putShared(files))}`, 303);
    } catch {
      return Response.redirect("/share?failed=1", 303);
    }
  }

  // src/lib/sw-cache.ts
  var CACHE = "ihateupload-static-v2";
  var IMMUTABLE = /\.(?:woff2?|png|svg|ico)$/;
  var CODE = /\.(?:js|css|mjs|wasm|ttf|webmanifest)$/;
  function cachePolicy(input) {
    if (input.method !== "GET")
      return "skip";
    const url = new URL(input.url);
    if (url.origin !== input.origin)
      return "skip";
    if (input.mode === "navigate")
      return "skip";
    if (VERSIONED_ASSET.test(url.pathname))
      return "cache-first";
    if (CODE.test(url.pathname))
      return "network-first";
    if (IMMUTABLE.test(url.pathname))
      return "cache-first";
    return "skip";
  }
  async function store(cache, request, response) {
    if (response.ok)
      await cache.put(request, response.clone()).catch(() => {
        return;
      });
    return response;
  }
  async function networkFirst(request) {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request);
      if (!response.ok)
        return await cache.match(request) ?? response;
      return await store(cache, request, response);
    } catch {
      const cached = await cache.match(request);
      if (cached)
        return cached;
      throw new Error("offline");
    }
  }
  async function cacheFirst(request) {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request);
    if (cached)
      return cached;
    return store(cache, request, await fetch(request));
  }

  // src/sw.ts
  self.addEventListener("install", (event) => {
    event.waitUntil(self.skipWaiting());
  });
  self.addEventListener("activate", (event) => {
    event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE && key !== PAGES).map((key) => caches.delete(key)))).then(() => self.registration.navigationPreload?.enable()).then(() => self.clients.claim()));
  });
  var saving = Promise.resolve();
  self.addEventListener("message", (event) => {
    const data = event.data;
    if (data?.type !== SAVE_PAGE || typeof data.path !== "string")
      return;
    const { origin, pathname } = new URL(data.path, self.location.origin);
    if (origin !== self.location.origin)
      return;
    saving = saving.then(async () => savePage({
      origin,
      code: await caches.open(CACHE),
      pages: await caches.open(PAGES),
      fetch: (path) => fetch(path),
      now: Date.now
    }, pathname)).catch(() => {
      return;
    });
    event.waitUntil(saving);
  });
  async function openPage(event) {
    try {
      return await event.preloadResponse ?? await fetch(event.request);
    } catch {
      const pages = await caches.open(PAGES);
      const saved = await pages.match(new URL(event.request.url).pathname);
      if (saved)
        return saved;
      const html = offlinePage(await readIndex(pages));
      return new Response(html, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
    }
  }
  self.addEventListener("fetch", (event) => {
    const request = event.request;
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
      origin: self.location.origin
    });
    if (policy === "network-first") {
      event.respondWith(networkFirst(request));
      return;
    }
    if (policy === "cache-first") {
      event.respondWith(cacheFirst(request));
    }
  });
})();

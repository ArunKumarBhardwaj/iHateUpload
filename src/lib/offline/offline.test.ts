import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { relaxedSimd, simd } from "wasm-feature-detect";

import { TOOLS } from "@/lib/tools";
import { needFiles, offlineNeeds, tesseractCore } from "./needs";
import { assetRefs, offlinePage, pageNeeds, pageTitle, readIndex, savePage, type Store } from "./saved-pages";

const origin = "https://example.test";
const DAY = 24 * 60 * 60 * 1000;

class FakeCache {
  items = new Map<string, Response>();
  key = (r: RequestInfo | URL) => new URL(r instanceof Request ? r.url : String(r), origin).pathname;
  async match(r: RequestInfo | URL) { return this.items.get(this.key(r))?.clone(); }
  async put(r: RequestInfo | URL, response: Response) { this.items.set(this.key(r), response); }
  async delete(r: RequestInfo | URL) { return this.items.delete(this.key(r)); }
  async keys() { return [...this.items.keys()].map((path) => new Request(origin + path)); }
  get paths() { return [...this.items.keys()].sort(); }
}

function site(files: Record<string, string>) {
  const code = new FakeCache();
  const pages = new FakeCache();
  const asked: string[] = [];
  const clock = { now: 0 };
  const store = {
    origin, code, pages, now: () => clock.now,
    fetch: async (path: string) => {
      asked.push(path);
      if (!(path in files)) return new Response("gone", { status: 404 });
      const type = path.includes(".") ? "application/octet-stream" : "text/html; charset=utf-8";
      return new Response(files[path], { headers: { "content-type": type } });
    },
  } as unknown as Store;
  return { files, code, pages, asked, clock, store };
}

const page = (chunk: string, title = "Tool") =>
  `<title>${title} — No Upload | iHateUpload</title><script src="/_next/static/chunks/${chunk}.js"></script>`;

test("finds build files in HTML, scripts and styles", () => {
  expect(assetRefs('<link href="/_next/static/immutable/chunks/a~b.css">', "/x", origin)).toEqual(["/_next/static/immutable/chunks/a~b.css"]);
  expect(assetRefs('Promise.all(["static/chunks/0.-k.js","static/chunks/z.js"])', "/_next/static/chunks/q.js", origin)).toEqual(["/_next/static/chunks/0.-k.js", "/_next/static/chunks/z.js"]);
  expect(assetRefs("@font-face{src:url(../media/f.s.p.1.woff2)}a{background:url(data:x)}", "/_next/static/chunks/q.css", origin)).toEqual(["/_next/static/media/f.s.p.1.woff2"]);
});

test("a saved page has everything it can load, however deep", async () => {
  const s = site({
    "/tools/a": page("one"),
    "/_next/static/chunks/one.js": 'load("static/chunks/two.js")',
    "/_next/static/chunks/two.js": 'load("static/chunks/three.js","static/chunks/one.js")',
    "/_next/static/chunks/three.js": "done",
  });
  await savePage(s.store, "/tools/a");
  expect(s.code.paths).toEqual(["one", "three", "two"].map((n) => `/_next/static/chunks/${n}.js`));
  expect(await (await s.pages.match("/tools/a"))!.text()).toContain("one.js");
  expect((await readIndex(s.store.pages)).pages["/tools/a"].title).toBe("Tool");
  s.asked.length = 0;
  await savePage(s.store, "/tools/a");
  expect(s.asked).toEqual(["/tools/a"]);
});

test("a page is not saved when part of its code is missing, and the last good copy stays", async () => {
  const s = site({ "/tools/a": page("one"), "/_next/static/chunks/one.js": "v1" });
  await savePage(s.store, "/tools/a");
  s.files["/tools/a"] = page("new");
  await expect(savePage(s.store, "/tools/a")).rejects.toThrow("new.js");
  expect(await (await s.pages.match("/tools/a"))!.text()).toContain("one.js");
  expect(s.code.paths).toContain("/_next/static/chunks/one.js");
});

test("a new release refreshes older pages and drops the old files", async () => {
  const s = site({ "/tools/a": page("a1"), "/tools/b": page("b1"), "/_next/static/chunks/a1.js": "", "/_next/static/chunks/b1.js": "" });
  await savePage(s.store, "/tools/a");
  await savePage(s.store, "/tools/b");
  await s.code.put("/codecs/x.wasm", new Response("kept"));
  Object.assign(s.files, { "/tools/a": page("a2"), "/tools/b": page("b2"), "/_next/static/chunks/a2.js": "", "/_next/static/chunks/b2.js": "" });
  s.clock.now = DAY + 1;
  await savePage(s.store, "/tools/b");
  expect(s.code.paths).toEqual(["/_next/static/chunks/a2.js", "/_next/static/chunks/b2.js", "/codecs/x.wasm"]);
});

test("a removed page is forgotten and only the latest 20 are kept", async () => {
  const s = site({ "/_next/static/chunks/c.js": "" });
  for (let i = 0; i < 22; i++) {
    s.files[`/tools/${i}`] = page("c");
    s.clock.now = i;
    await savePage(s.store, `/tools/${i}`);
  }
  const saved = Object.keys((await readIndex(s.store.pages)).pages);
  expect(saved).toHaveLength(20);
  expect(saved).not.toContain("/tools/0");
  delete s.files["/tools/5"];
  await savePage(s.store, "/tools/5");
  expect(await s.pages.match("/tools/5")).toBeUndefined();
});

test("reads a page's needs and title", () => {
  expect(pageNeeds('<meta name="offline-needs" content="pdf ocr"/>')).toEqual(["pdf", "ocr"]);
  expect(pageNeeds('<meta name="offline-needs" content=""/>')).toEqual([]);
  expect(pageNeeds("<p>")).toEqual([]);
  expect(pageTitle("<title>Merge PDF Free — No Upload | iHateUpload</title>")).toBe("Merge PDF Free");
});

test("the offline notice lists saved pages, newest first", () => {
  const html = offlinePage({ refs: {}, pages: { "/tools/a": { title: "A", at: 1, assets: [] }, "/tools/b": { title: "B", at: 2, assets: [] } } });
  expect(html.indexOf("/tools/b")).toBeLessThan(html.indexOf("/tools/a"));
  expect(offlinePage({ refs: {}, pages: {} })).toContain("No page is saved");
});

test("every listed data file exists, and unknown needs are ignored", () => {
  const needs = [...new Set(TOOLS.flatMap(offlineNeeds))];
  expect(needs.sort()).toEqual(["7z", "archive", "barcode", "compress", "documents", "form", "ocr", "pdf"]);
  // pdfjs, tesseract and tessdata are copied into public/ by the build; their names are checked at the source.
  const source = (file: string) =>
    file
      .replace(/^\/zxing\/[^/]+\//, "node_modules/zxing-wasm/dist/reader/")
      .replace(/^\/libarchive\/[^/]+\//, "node_modules/libarchive.js/dist/")
      .replace(/^\/7z-wasm\/[^/]+\//, "node_modules/7z-wasm/")
      .replace(/^\/pdf\.worker/, "node_modules/pdfjs-dist/legacy/build/pdf.worker")
      .replace(/^\/codecs\//, "public/codecs/")
      .replace(/^\/fonts\//, "public/fonts/")
      .replace(/^\/pdfjs\/[^/]+\//, "node_modules/pdfjs-dist/")
      .replace(/^\/tesseract\/[^/]+\/worker/, "node_modules/tesseract.js/dist/worker")
      .replace(/^\/tesseract\/[^/]+\//, "node_modules/tesseract.js-core/")
      .replace(/^\/tessdata\/([^/]+)\//, "node_modules/@tesseract.js-data/eng/$1/");
  for (const file of needFiles(needs)) expect([file, existsSync(source(file))]).toEqual([file, true]);
  expect(needFiles(["nope", "toString"])).toEqual([]);
});

test("tools that read or make PDFs keep the PDF viewer", () => {
  const needs = (id: string) => offlineNeeds(TOOLS.find((t) => t.id === id)!);
  expect(needs("merge-pdf")).toEqual(["pdf"]);
  expect(needs("svg-to-pdf")).toEqual(["pdf"]);
  expect(needs("word-to-pdf")).toEqual(["pdf", "documents"]);
  expect(needs("crop-image")).toEqual([]);
});

test("picks the same OCR core as tesseract.js", async () => {
  const want = (await relaxedSimd()) ? "relaxedsimd-lstm" : (await simd()) ? "simd-lstm" : "lstm";
  expect(tesseractCore()).toEndWith(`tesseract-core-${want}.wasm.js`);
  expect(tesseractCore(() => false)).toEndWith("tesseract-core-lstm.wasm.js");
});

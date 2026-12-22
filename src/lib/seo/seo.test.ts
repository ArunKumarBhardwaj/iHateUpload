import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

import sitemap from "@/app/sitemap";
import { indexPages, INDEXNOW_KEY } from "@/lib/seo/index-pages";
import { EXAMS } from "@/lib/exam-photo/specs";
import { examSeo } from "@/lib/exam-photo/seo";
import { compareCopy, comparePages } from "@/lib/seo/alternatives";
import { clip } from "@/lib/seo/fit";
import { refreshDates } from "@/lib/seo/page-dates";
import dates from "@/lib/seo/page-dates.json";
import { siteUrl } from "@/lib/site";
import { TOOL_FAQ } from "@/lib/tool-faq";
import { pageLinks } from "@/lib/tool-areas";
import { TOOLS } from "@/lib/tools";

// Google shows about 60 to 70 characters of a title and 155 to 160 of a description.
const TITLE_MAX = 70;
const DESCRIPTION_MAX = 160;
const SUFFIX = " | iHateUpload";

// Editors that shipped with a single FAQ, before two were required. Do not add to this list.
const ONE_FAQ_ONLY = new Set([
  "json-formatter", "base64-converter", "diff-checker", "jwt-decoder", "text-case-converter",
  "background-remover", "image-upscaler", "barcode-generator", "base64-to-image", "merge-excel",
  "pdf-studio", "social-image-maker", "collage-maker", "image-to-text", "image-to-excel",
  "signature-generator",
]);

describe("tool page SEO", () => {
  test("titles fit in a search result", () => {
    const long = TOOLS.filter((t) => (t.seoTitle + SUFFIX).length > TITLE_MAX)
      .map((t) => `${t.id}: ${(t.seoTitle + SUFFIX).length}`);
    expect(long).toEqual([]);
  });

  test("descriptions fit in a search result", () => {
    const long = TOOLS.filter((t) => t.seoDescription.length > DESCRIPTION_MAX)
      .map((t) => `${t.id}: ${t.seoDescription.length}`);
    expect(long).toEqual([]);
  });

  test("every title, description and slug is unique", () => {
    for (const key of ["seoTitle", "seoDescription", "slug"] as const) {
      const seen = new Map<string, string>();
      for (const t of TOOLS) {
        expect(seen.get(t[key].toLowerCase()) ?? t.id).toBe(t.id);
        seen.set(t[key].toLowerCase(), t.id);
      }
    }
  });

  test("slugs are lowercase words joined by hyphens", () => {
    expect(TOOLS.filter((t) => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(t.slug)).map((t) => t.slug)).toEqual([]);
  });

  test("every tool page is in the sitemap", () => {
    const urls = new Set(sitemap().map((entry) => entry.url));
    expect(TOOLS.filter((t) => !urls.has(siteUrl(`/tools/${t.slug}`))).map((t) => t.slug)).toEqual([]);
  });

  test("every tool has an FAQ, and new tools at least two answers", () => {
    const short = TOOLS.filter((t) => (TOOL_FAQ[t.id]?.length ?? 0) < (ONE_FAQ_ONLY.has(t.id) ? 1 : 2));
    expect(short.map((t) => t.id)).toEqual([]);
  });

  test("the one-answer list only shrinks", () => {
    const grown = [...ONE_FAQ_ONLY].filter((id) => (TOOL_FAQ[id as keyof typeof TOOL_FAQ]?.length ?? 0) > 1);
    expect(grown).toEqual([]);
  });
});

describe("other landing pages", () => {
  test("exam and comparison pages fit in a search result too", () => {
    const pages = [
      ...EXAMS.map((e) => ({ id: e.slug, ...examSeo(e) })),
      ...comparePages().map((r) => ({ id: r.slug!, ...compareCopy(r.feature) })),
    ];
    const long = pages.flatMap((p) => [
      ...((p.title + SUFFIX).length > TITLE_MAX ? [`${p.id} title ${(p.title + SUFFIX).length}`] : []),
      ...(p.description.length > DESCRIPTION_MAX ? [`${p.id} description ${p.description.length}`] : []),
    ]);
    expect(long).toEqual([]);
  });
});

describe("share card text", () => {
  test("short text is kept whole", () => {
    expect(clip("Merge PDF", 60)).toBe("Merge PDF");
  });

  test("long text is cut on a word with an ellipsis", () => {
    const out = clip("Convert PDF tables to Excel with real cells and dates that stay dates", 30);
    expect(out.length).toBeLessThanOrEqual(30);
    expect(out).toBe("Convert PDF tables to Excel…");
  });
});

describe("search engine indexing", () => {
  test("every sitemap page has a fingerprint, and nothing else does", () => {
    expect(Object.keys(indexPages()).sort()).toEqual(sitemap().map((e) => e.url).sort());
  });

  test("the IndexNow key file is published at the site root", () => {
    expect(INDEXNOW_KEY).toMatch(/^[a-f0-9]{32}$/);
    expect(readFileSync(`public/${INDEXNOW_KEY}.txt`, "utf8")).toBe(INDEXNOW_KEY);
  });

  test("a tool's fingerprint moves when its search text changes, and only its own", () => {
    const before = indexPages();
    const tool = TOOLS[0];
    const saved = tool.seoTitle;
    tool.seoTitle = saved + " changed";
    try {
      const after = indexPages();
      const moved = Object.keys(after).filter((url) => after[url] !== before[url]);
      expect(moved).toEqual([siteUrl(`/tools/${tool.slug}`)]);
    } finally {
      tool.seoTitle = saved;
    }
  });
});

describe("sitemap dates", () => {
  test("are current; if this fails, run: bun scripts/page-dates.ts", () => {
    const stale = refreshDates(dates, indexPages(), "changed");
    expect(Object.keys(stale).filter((url) => stale[url].date === "changed")).toEqual([]);
    expect(sitemap().every((entry) => /^\d{4}-\d\d-\d\d$/.test(String(entry.lastModified)))).toBe(true);
  });

  test("move only for pages that changed", () => {
    const saved = { a: { print: "1", date: "2026-01-01" }, b: { print: "2", date: "2026-01-01" }, gone: { print: "3", date: "2026-01-01" } };
    expect(refreshDates(saved, { a: "1", b: "9", c: "4" }, "2026-02-02")).toEqual({
      a: { print: "1", date: "2026-01-01" },
      b: { print: "9", date: "2026-02-02" },
      c: { print: "4", date: "2026-02-02" },
    });
  });
});

test("every tool page is linked from at least three others", () => {
  const links = new Map(TOOLS.map((t) => [t.id, 0]));
  for (const tool of TOOLS) {
    const to = pageLinks(tool);
    expect(to).not.toContain(tool);
    expect(new Set(to).size).toBe(to.length);
    for (const t of to) links.set(t.id, links.get(t.id)! + 1);
  }
  expect([...links].filter(([, n]) => n < 3)).toEqual([]);
});

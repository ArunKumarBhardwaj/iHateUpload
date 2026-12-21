import { describe, expect, test } from "bun:test";

import sitemap from "@/app/sitemap";
import { clip } from "@/lib/seo/share-card";
import { siteUrl } from "@/lib/site";
import { TOOL_FAQ } from "@/lib/tool-faq";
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

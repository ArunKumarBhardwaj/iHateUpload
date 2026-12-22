/**
 * Every page in the sitemap with a fingerprint of the data that writes it. A deploy compares these with
 * the previous deploy's, and only new or changed pages are sent to search engines.
 */
import sitemap from "@/app/sitemap";
import { EXAMS } from "@/lib/exam-photo/specs";
import { COMPARE_ROWS, comparePages, ONLY_OURS, OPTIONS, RIVAL, RIVAL_FAQ } from "@/lib/seo/alternatives";
import { COMPRESS_TARGETS } from "@/lib/seo/compress-targets";
import { siteUrl } from "@/lib/site";
import { TOOL_FAQ } from "@/lib/tool-faq";
import { TOOLS } from "@/lib/tools";

/** IndexNow key. Public by design: search engines check it at /<key>.txt on this site. */
export const INDEXNOW_KEY = "550188b2ce2c68a079f33885df8c777f";

/** FNV-1a, enough to notice that a page's text changed. */
function fingerprint(value: unknown): string {
  let h = 0x811c9dc5;
  const text = JSON.stringify(value);
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

export function indexPages(): Record<string, string> {
  const data = new Map<string, unknown>();
  for (const tool of TOOLS) data.set(siteUrl(`/tools/${tool.slug}`), [tool, TOOL_FAQ[tool.id]]);
  for (const target of COMPRESS_TARGETS) data.set(siteUrl(`/${target.slug}`), target);
  for (const exam of EXAMS) data.set(siteUrl(`/exam-photo/${exam.slug}`), exam);
  for (const row of comparePages()) data.set(siteUrl(`/alternatives/${RIVAL.slug}/${row.slug}`), row);
  data.set(siteUrl(`/alternatives/${RIVAL.slug}`), [RIVAL, COMPARE_ROWS, ONLY_OURS, OPTIONS, RIVAL_FAQ]);
  // The home page and the tool list change whenever a tool is added or renamed.
  const list = TOOLS.map((t) => [t.slug, t.title, t.description]);
  data.set(siteUrl("/"), list);
  data.set(siteUrl("/tools"), list);
  return Object.fromEntries(sitemap().map(({ url }) => [url, fingerprint(data.get(url) ?? url)]));
}

/**
 * Keeps src/lib/seo/page-dates.json true: a page whose text changed gets today's date, the rest keep theirs.
 * The sitemap reads these dates, and Google only trusts them while they are accurate.
 *
 *   bun scripts/page-dates.ts
 */
import { writeFileSync } from "node:fs";

import { indexPages } from "@/lib/seo/index-pages";
import { refreshDates } from "@/lib/seo/page-dates";
import saved from "@/lib/seo/page-dates.json";

const today = new Date().toISOString().slice(0, 10);
const next = refreshDates(saved, indexPages(), today);
const changed = Object.keys(next).filter((url) => next[url].date !== (saved as typeof next)[url]?.date);
writeFileSync(new URL("../src/lib/seo/page-dates.json", import.meta.url).pathname, JSON.stringify(next, null, 1) + "\n");
console.log(`${changed.length} of ${Object.keys(next).length} pages dated ${today}`);

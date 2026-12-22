import type { MetadataRoute } from "next";

import { EXAMS } from "@/lib/exam-photo/specs";
import { comparePages, RIVAL } from "@/lib/seo/alternatives";
import { COMPRESS_TARGETS } from "@/lib/seo/compress-targets";
import type { PageDates } from "@/lib/seo/page-dates";
import saved from "@/lib/seo/page-dates.json";
import { SITE_ORIGIN, siteUrl } from "@/lib/site";
import { TOOLS } from "@/lib/tools";

const dates: PageDates = saved;

/** Google ignores priority and changefreq, so only the address and the day the page last changed are given. */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = [
    { url: SITE_ORIGIN + "/" },
    { url: siteUrl("/tools") },
    { url: siteUrl("/privacy") },
    { url: siteUrl("/tools/workflow") },
    ...TOOLS.map((tool) => ({ url: siteUrl(`/tools/${tool.slug}`) })),
    ...COMPRESS_TARGETS.map((target) => ({ url: siteUrl(`/${target.slug}`) })),
    ...EXAMS.map((exam) => ({ url: siteUrl(`/exam-photo/${exam.slug}`) })),
    { url: siteUrl("/alternatives") },
    { url: siteUrl(`/alternatives/${RIVAL.slug}`) },
    ...comparePages().map((row) => ({ url: siteUrl(`/alternatives/${RIVAL.slug}/${row.slug}`) })),
  ];
  return pages.map(({ url }) => ({ url, lastModified: dates[url]?.date }));
}

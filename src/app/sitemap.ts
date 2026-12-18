import type { MetadataRoute } from "next";

import { EXAMS } from "@/lib/exam-photo/specs";
import { comparePages, RIVAL } from "@/lib/seo/alternatives";
import { COMPRESS_TARGETS } from "@/lib/seo/compress-targets";
import { SITE_ORIGIN, siteUrl } from "@/lib/site";
import { TOOLS } from "@/lib/tools";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: SITE_ORIGIN + "/",
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: siteUrl("/tools"),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: siteUrl("/privacy"),
      changeFrequency: "yearly",
      priority: 0.2,
    },
    { url: siteUrl("/tools/workflow") },
    ...TOOLS.map((tool) => ({
      url: siteUrl(`/tools/${tool.slug}`),
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
    ...COMPRESS_TARGETS.map((target) => ({
      url: siteUrl(`/${target.slug}`),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    ...EXAMS.map((exam) => ({
      url: siteUrl(`/exam-photo/${exam.slug}`),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    {
      url: siteUrl("/alternatives"),
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: siteUrl(`/alternatives/${RIVAL.slug}`),
      changeFrequency: "monthly",
      priority: 0.6,
    },
    ...comparePages().map((row) => ({
      url: siteUrl(`/alternatives/${RIVAL.slug}/${row.slug}`),
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
  ];
}

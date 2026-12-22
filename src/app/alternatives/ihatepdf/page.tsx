import type { Metadata } from "next";
import Link from "next/link";

import { CompareList } from "@/components/seo/compare";
import { FaqSection } from "@/components/seo/faq-section";
import { JsonLd } from "@/components/seo/json-ld";
import {
  COMPARE_ROWS,
  ONLY_OURS,
  ONLY_OURS_CHECKED,
  OPTIONS,
  RIVAL,
  RIVAL_FAQ,
} from "@/lib/seo/alternatives";
import { breadcrumbLd, faqPageLd } from "@/lib/seo/json-ld";
import { getTool } from "@/lib/tools";
import { socialMeta } from "@/lib/seo/social";

const TITLE = `${RIVAL.name} Alternatives: ${OPTIONS.length + 1} Options Compared`;
const DESCRIPTION = `${RIVAL.name} alternatives compared: iHateUpload tested on ${COMPARE_ROWS.length} features, plus ${OPTIONS.map((o) => o.name).join(", ")}. See who wins and where your files go.`;

const TRY = ["compress-pdf", "merge-pdf", "pdf-to-word", "edit-pdf", "redact-pdf", "sign-pdf"] as const;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: `/alternatives/${RIVAL.slug}` },
  ...socialMeta({ title: TITLE, description: DESCRIPTION, url: `/alternatives/${RIVAL.slug}`, type: "article" }),
};

export default function RivalPage() {
  const better = COMPARE_ROWS.filter((r) => r.verdict === "better");
  const equal = COMPARE_ROWS.filter((r) => r.verdict === "equal");
  const gap = COMPARE_ROWS.filter((r) => r.verdict === "gap");
  const onlyOurs = ONLY_OURS.map(getTool).filter((t) => t !== undefined);

  return (
    <div className="mx-auto max-w-[90rem] px-6 py-12 sm:py-16">
      <JsonLd
        data={breadcrumbLd([
          { name: "Home", path: "/" },
          { name: "Alternatives", path: "/alternatives" },
          { name: `vs ${RIVAL.name}`, path: `/alternatives/${RIVAL.slug}` },
        ])}
      />
      <JsonLd data={faqPageLd(RIVAL_FAQ)} />
      <div className="mx-auto max-w-3xl">
        <h1 className="text-balance text-[1.75rem] leading-tight font-bold text-ink sm:text-3xl">
          {RIVAL.name} alternatives
        </h1>
        <p className="mt-3 text-lg leading-relaxed text-ink">
          The closest alternative to {RIVAL.name} is iHateUpload. It is free, needs no account, and
          works on your files in the browser too. We compared {COMPARE_ROWS.length} features:
          iHateUpload is ahead on {better.length}, even on {equal.length} and behind on {gap.length}.
        </p>
        <p className="mt-3 text-sm text-muted-foreground">
          We make iHateUpload, so every verdict below shows how we checked it and when.
        </p>
        <h2 className="mt-8 text-base font-semibold text-ink">Try it now</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {TRY.map((id) => getTool(id)).map((tool) =>
            tool ? (
              <li key={tool.id}>
                <Link
                  href={`/tools/${tool.slug}`}
                  className="inline-flex rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90"
                >
                  {tool.title}
                </Link>
              </li>
            ) : null,
          )}
        </ul>
      </div>

      <section className="mt-12">
        <h2 className="text-xl font-bold text-ink sm:text-[1.375rem]">Other options</h2>
        <ul className="mt-5 grid gap-3 lg:grid-cols-3">
          {OPTIONS.map((option) => (
            <li key={option.name} className="rounded-2xl border border-ink/8 bg-card p-4">
              <h3 className="text-base font-semibold text-ink">{option.name}</h3>
              <dl className="mt-3 grid gap-2 text-sm leading-relaxed">
                <div>
                  <dt className="font-medium text-ink">Best for</dt>
                  <dd className="text-muted-foreground">{option.bestFor}</dd>
                </div>
                <div>
                  <dt className="font-medium text-ink">Your files</dt>
                  <dd className="text-muted-foreground">{option.files}</dd>
                </div>
              </dl>
              <p className="mt-3 text-sm text-muted-foreground">
                <a
                  href={option.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-signal-ink underline-offset-2 hover:underline"
                >
                  Their own page
                </a>
                , read {option.checked}. We have not run our tests on it.
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-12">
        <h2 className="text-xl font-bold text-ink sm:text-[1.375rem]">
          Where iHateUpload is ahead ({better.length})
        </h2>
        <CompareList rows={better} />
      </section>

      <section className="mt-12">
        <h2 className="text-xl font-bold text-ink sm:text-[1.375rem]">
          Where we are even ({equal.length})
        </h2>
        <CompareList rows={equal} />
      </section>

      <section className="mt-12">
        <h2 className="text-xl font-bold text-ink sm:text-[1.375rem]">
          Where {RIVAL.name} is ahead ({gap.length})
        </h2>
        <CompareList rows={gap} />
      </section>

      <section className="mt-12">
        <h2 className="text-xl font-bold text-ink sm:text-[1.375rem]">
          Tools only iHateUpload has
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Not in {RIVAL.name}&apos;s sitemap when we checked on {ONLY_OURS_CHECKED}.
        </p>
        <ul className="mt-5 flex flex-wrap gap-2">
          {onlyOurs.map((tool) => (
            <li key={tool.id}>
              <Link
                href={`/tools/${tool.slug}`}
                className="inline-flex rounded-xl border border-ink/10 bg-card px-4 py-2 text-sm font-medium text-ink hover:bg-surface"
              >
                {tool.title}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <FaqSection items={RIVAL_FAQ} />
    </div>
  );
}

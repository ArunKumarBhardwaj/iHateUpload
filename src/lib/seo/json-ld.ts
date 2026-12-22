import type { FaqItem } from "@/lib/tool-faq";
import { SITE_ORIGIN, siteUrl } from "@/lib/site";

/** Serialises JSON-LD for a <script> tag; `<` is escaped so text can't close the tag. */
export function jsonLdHtml(data: object): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function faqPageLd(items: FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
}

export function breadcrumbLd(trail: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: siteUrl(crumb.path),
    })),
  };
}

/** Tells Google the site's name and logo. It reads them from the home page only. */
export function siteLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", name: "iHateUpload", alternateName: ["I Hate Upload", "ihateupload.com"], url: siteUrl("/"), publisher: { "@id": `${SITE_ORIGIN}/#org` } },
      { "@type": "Organization", "@id": `${SITE_ORIGIN}/#org`, name: "iHateUpload", url: siteUrl("/"), logo: siteUrl("/icon-512.png") },
    ],
  };
}

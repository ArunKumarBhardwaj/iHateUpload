import type { Metadata } from "next";

import { HomePage } from "@/components/home/home-page";
import { TOOLS } from "@/lib/tools";
import { jsonLdHtml, siteLd } from "@/lib/seo/json-ld";
import { socialMeta } from "@/lib/seo/social";

export const metadata: Metadata = {
  // The layout's "| iHateUpload" ending is not added to the page beside it.
  title: { absolute: "Free Online PDF & Image Tools — No Upload | iHateUpload" },
  description:
    "Compress image, merge PDF, convert PDF to JPG, HEIC to JPG, and more — free in your browser. No upload, no signup, no watermark.",
  alternates: { canonical: "/" },
  ...socialMeta({
    title: "Free Online PDF & Image Tools — No Upload",
    description: "Compress image, merge PDF, convert PDF, HEIC to JPG, and more. Files stay on your device.",
    url: "/",
  }),
};

export default function Home() {
  return (
    // The page sits beside the sidebar, so it measures its own room and not the window.
    <div className="@container">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(siteLd()) }} />
      <HomePage toolCount={TOOLS.length} />
    </div>
  );
}

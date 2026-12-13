import type { Metadata } from "next";

import { ToolDirectory } from "@/components/tool-directory";

export const metadata: Metadata = {
  title: "All PDF and Image Tools — No Upload",
  description:
    "Every iHateUpload tool in one list. Compress, crop, convert, merge, and more. Files stay in this tab.",
  alternates: { canonical: "/tools" },
  openGraph: {
    title: "All PDF and Image Tools — No Upload",
    description:
      "Every iHateUpload tool in one list. Files stay in this tab.",
    url: "/tools",
    type: "website",
  },
};

export default function ToolsIndexPage() {
  return (
    <div className="mx-auto max-w-[84rem] px-5 py-8 sm:px-8 sm:py-12">
      <ToolDirectory />
    </div>
  );
}

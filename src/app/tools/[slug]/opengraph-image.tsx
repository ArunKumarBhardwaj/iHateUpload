import { notFound } from "next/navigation";

import { SHARE_SIZE, shareCard } from "@/lib/seo/share-card";
import { getTool, TOOLS } from "@/lib/tools";

export const alt = "iHateUpload tool. Free, runs in your browser, nothing is uploaded.";
export const size = SHARE_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  return TOOLS.map((tool) => ({ slug: tool.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tool = getTool(slug);
  if (!tool) notFound();
  return shareCard({ kicker: "Free tool", title: tool.title, detail: tool.description });
}

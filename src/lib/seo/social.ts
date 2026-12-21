import type { Metadata } from "next";

export const SITE_NAME = "iHateUpload";

// The site card from src/app/opengraph-image.tsx. Named on every page because Next drops an inherited
// file image as soon as a nested page sets its own openGraph.
const SITE_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "iHateUpload. Free PDF, image, video and file tools that never upload your files.",
};

/**
 * Link-preview tags for one page. Pass `ownImage` when the route has its own opengraph-image file,
 * which then supplies the picture.
 */
export function socialMeta({
  title,
  description,
  url,
  ownImage = false,
  type = "website",
}: {
  title: string;
  description: string;
  url: string;
  ownImage?: boolean;
  type?: "website" | "article";
}): Pick<Metadata, "openGraph" | "twitter"> {
  const images = ownImage ? undefined : [SITE_IMAGE];
  return {
    openGraph: { title, description, url, type, siteName: SITE_NAME, ...(images && { images }) },
    twitter: { card: "summary_large_image", title, description, ...(images && { images }) },
  };
}

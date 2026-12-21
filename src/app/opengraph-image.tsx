import { SHARE_SIZE, shareCard } from "@/lib/seo/share-card";
import { TOOLS } from "@/lib/tools";

export const alt = "iHateUpload. Free PDF, image, video and file tools that never upload your files.";
export const size = SHARE_SIZE;
export const contentType = "image/png";

export default function Image() {
  return shareCard({
    kicker: `${TOOLS.length} free tools`,
    title: "PDF, image and file tools that never upload",
    detail: "Merge, compress and convert files right in your browser. Your files stay on your device.",
  });
}

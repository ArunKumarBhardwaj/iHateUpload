"use client";

import { ShieldCheck } from "lucide-react";
import { usePathname } from "next/navigation";

/** The footer's privacy claims, which are false for the tools that send text to Gemini. */
export function FooterClaims() {
  const path = usePathname();
  const onAsk = ["/tools/ask-pdf", "/tools/translate-pdf", "/tools/summarize-pdf"].includes(path);
  return (
    <p className="flex items-center gap-3 font-medium">
      <ShieldCheck className="size-5 shrink-0 text-signal" aria-hidden />
      {onAsk ? "Your PDF stays on this device. Extracted text goes to Google Gemini." : "Your files stay on this device."}
    </p>
  );
}

import { ArrowUp } from "lucide-react";
import Link from "next/link";

import { FooterClaims } from "@/components/footer-claims";
import { FooterWordmark } from "@/components/footer-wordmark";
import { GROUP_COLOR } from "@/components/tool-icon";
import { TOOL_GROUPS } from "@/lib/tool-groups";
import { getTool, type ToolId } from "@/lib/tools";

// The handful people search for by name; the full list lives on /tools.
const MOST_USED: ToolId[] = [
  "compress-pdf",
  "merge-pdf",
  "word-to-pdf",
  "pdf-to-word",
  "pdf-to-jpg",
  "heic-to-jpg",
  "compress-to-size",
  "exam-photo",
];

export function SiteFooter() {
  return (
    <footer className="@container relative z-10 mt-16 overflow-hidden border-t border-ink/10 font-sans">
      <div className="mx-auto grid max-w-[84rem] grid-cols-2 gap-x-6 gap-y-10 px-5 sm:px-8 py-14 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="col-span-2 max-w-xs lg:col-span-1">
          <p className="text-sm font-semibold text-ink">Private by design</p>
          <FooterClaims />
        </div>

        <FooterColumn title="Browse by category">
          {TOOL_GROUPS.map((group) => (
            <li key={group.id}>
              {/* A plain anchor so the hash change fires on that page too. */}
              <a href={`/tools#${group.id}`} className="footer-link gap-2">
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: GROUP_COLOR[group.id] }}
                  aria-hidden
                />
                <span>{group.title}</span>
              </a>
            </li>
          ))}
        </FooterColumn>

        <FooterColumn title="Most used">
          {MOST_USED.map((id) => {
            const tool = getTool(id);
            if (!tool) return null;
            return (
              <li key={id}>
                <Link href={`/tools/${tool.slug}`} className="footer-link">
                  <span>{tool.title}</span>
                </Link>
              </li>
            );
          })}
        </FooterColumn>

        <FooterColumn title="About">
          <li>
            <Link href="/privacy" className="footer-link">
              <span>How your files stay private</span>
            </Link>
          </li>
          <li>
            <Link href="/privacy#check" className="footer-link">
              <span>Check it yourself</span>
            </Link>
          </li>
          <li>
            <Link href="/tools" className="footer-link">
              <span>All tools</span>
            </Link>
          </li>
          <li>
            <Link href="/alternatives" className="footer-link">
              <span>Compare alternatives</span>
            </Link>
          </li>
        </FooterColumn>
      </div>

      <div className="mx-auto flex max-w-[84rem] items-center justify-between gap-4 border-t border-ink/8 px-5 sm:px-8 py-5 text-xs text-muted-foreground">
        <p>© 2026 iHateUpload. Made for people who hate the upload.</p>
        <a href="#" className="group pressable inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap hover:text-ink">
          Back to top
          <ArrowUp
            className="size-3.5 transition-transform duration-200 ease-out group-hover:-translate-y-0.5"
            aria-hidden
          />
        </a>
      </div>

      <FooterWordmark />
    </footer>
  );
}

function FooterColumn({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="text-sm font-semibold text-ink">{title}</p>
      <ul className="mt-4 space-y-1 text-sm text-muted-foreground">{children}</ul>
    </div>
  );
}

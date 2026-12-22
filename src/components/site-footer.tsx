import { ArrowUp } from "lucide-react";
import Link from "next/link";
import { FooterClaims } from "@/components/footer-claims";
import { Logo } from "@/components/logo";
import { COFFEE_URL } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-ink/10 bg-card text-sm">
      <div className="mx-auto max-w-[84rem] px-5 py-5 sm:px-8">
        <div className="flex items-center justify-between gap-4">
          <FooterClaims />
          <a href="#" aria-label="Back to top" className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary hover:bg-signal/10 hover:text-signal">
            <ArrowUp size={18} />
          </a>
        </div>
        <div className="mt-4 flex flex-wrap-reverse items-center justify-between gap-x-8 gap-y-3 border-t border-ink/10 pt-3 text-muted-foreground">
          <Link href="/" aria-label="iHateUpload home" className="flex text-lg text-ink"><Logo /></Link>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-5 [&_a]:py-2 [&_a:hover]:text-signal-ink">
            <Link href="/tools">All tools</Link>
            <Link href="/tools/workflow">Workflow</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/privacy#check">Verify locally</Link>
            <Link href="/alternatives">Alternatives</Link>
            <a href={COFFEE_URL} target="_blank" rel="noopener">Buy me a coffee</a>
          </nav>
        </div>
      </div>
    </footer>
  );
}

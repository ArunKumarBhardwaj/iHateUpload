import { cn } from "@/lib/utils";

/** The brand colours. They do not change between redesigns: see "Brand" in AGENTS.md. */
export const BRAND = { ink: "#1f1d26", lilac: "#d9ceff", violet: "#5a45d6", onDark: { ink: "#f6f4fa", dot: "#c4b5ff" } } as const;

/** The mark: an i and a U in one line. src/app/icon.svg and the PNG icons are the same drawing on lilac. */
export function LogoMark({ ink = BRAND.ink, dot = BRAND.violet, size, className }: { ink?: string; dot?: string; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} fill="none" className={className} aria-hidden>
      <path d="M18 30v6.500a14 14 0 0 0 28 0V14" stroke={ink} strokeWidth="16" strokeLinecap="round" />
      <circle cx="18" cy="11.500" r="8.500" fill={dot} />
    </svg>
  );
}

/** The mark and the name, always together. */
export function Logo({ onDark = false, className }: { onDark?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-[0.36em] font-display leading-none font-bold tracking-[-0.03em]", className)}>
      <LogoMark className="size-[1.1em] shrink-0" {...(onDark ? BRAND.onDark : {})} />
      iHateUpload
    </span>
  );
}

import type { FaqItem } from "@/lib/tool-faq";

/** Visible FAQ; the same items go out as FAQPage JSON-LD, so they must match. */
export function FaqSection({ items }: { items: FaqItem[] }) {
  if (items.length === 0) return null;
  return (
    <section className="mt-20">
      <h2 className="text-balance text-4xl leading-none font-bold text-ink sm:text-5xl">
        Frequently asked questions
      </h2>
      <div className="float mt-6 divide-y divide-ink/8 rounded-[1.75rem]">
        {items.map((item) => (
          <details key={item.q} className="group px-5 py-5 sm:px-7">
            <summary className="cursor-pointer text-base font-semibold text-ink marker:text-ink/30">
              {item.q}
            </summary>
            <p className="mt-2 max-w-[70ch] leading-relaxed text-muted-foreground">
              {item.a}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}

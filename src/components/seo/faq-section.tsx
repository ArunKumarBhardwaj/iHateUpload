import type { FaqItem } from "@/lib/tool-faq";

/** Visible FAQ; the same items go out as FAQPage JSON-LD, so they must match. */
export function FaqSection({ items }: { items: FaqItem[] }) {
  if (items.length === 0) return null;
  return (
    <section className="mt-12">
      <h2 className="text-xl font-bold text-ink sm:text-[1.375rem]">
        Frequently asked questions
      </h2>
      <div className="mt-3 divide-y divide-ink/12 border-y border-ink/12">
        {items.map((item) => (
          <details key={item.q} className="group py-4">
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

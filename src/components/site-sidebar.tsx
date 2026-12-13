"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";

import { useMyTools } from "@/components/star-tool";
import { ToolIcon } from "@/components/tool-icon";
import { AREAS, knownTools, POPULAR, relatedTools } from "@/lib/tool-areas";
import { TOOLS, type ToolDefinition, type ToolId } from "@/lib/tools";
import { cn } from "@/lib/utils";

/** The drawing that stands for each group. Any group not named here uses its first tool. */
const GROUP_ICON: Record<string, ToolId> = {
  "pdf-organize": "organize-pdf",
  "pdf-from-pdf": "pdf-to-word",
  "pdf-read": "ocr-pdf",
  "media-video": "compress-video",
  "media-audio": "convert-audio",
};

/**
 * The tools, always in view on a wide screen: the ones like the open tool, the popular ones, then every
 * group, opening in place. While a file is open it steps aside, unless the screen has room for both.
 */
export function SiteSidebar() {
  const pathname = usePathname();
  const mine = useMyTools();
  const [open, setOpen] = useState<string | null>(null);
  const current = TOOLS.find((tool) => pathname === `/tools/${tool.slug}`);

  const lists = useMemo(() => {
    const similar = current ? relatedTools(current, 6) : [];
    const yours = knownTools(mine.starred).slice(0, 6);
    const popular = knownTools(POPULAR).filter((tool) => !similar.includes(tool));
    return [
      { title: "Similar tools", tools: similar },
      { title: "Starred", tools: yours },
      // The home page already shows the popular tools large.
      { title: "Popular", tools: pathname === "/" ? [] : popular.slice(0, 6) },
    ].filter((list) => list.tools.length);
  }, [current, mine.starred, pathname]);

  return (
    <aside
      className="sticky top-16 hidden h-[calc(100dvh-4rem)] w-64 shrink-0 self-start border-r border-ink/10 bg-card lg:block max-[87.5rem]:group-has-data-panes/shell:hidden"
    >
      <nav aria-label="Tools" className="h-full overflow-y-auto overscroll-contain px-3 py-4 [scrollbar-width:thin]">
        {lists.map((list) => (
          <div key={list.title} className="pb-3">
            <Title>{list.title}</Title>
            <ul>
              {list.tools.map((tool) => (
                <ToolRow key={tool.id} tool={tool} current={tool === current} />
              ))}
            </ul>
          </div>
        ))}
        {AREAS.map((area) => (
          <div key={area.id} className="border-t border-ink/8 py-3 first:border-t-0 first:pt-0 last:pb-0">
            <Title>{area.title}</Title>
            <ul>
              {area.sections.map((section) => {
                const key = `${area.id}-${section.id}`;
                const expanded = open === key;
                return (
                  <li key={key}>
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => setOpen(expanded ? null : key)}
                      className="pressable flex min-h-10 w-full items-center gap-2.5 rounded-xl px-2 py-1 text-left text-[15px] leading-tight font-medium hover:bg-ink/[0.045]"
                    >
                      <ToolIcon id={GROUP_ICON[key] ?? section.tools[0].id} className="size-8" />
                      <span className="min-w-0 flex-1">{section.title}</span>
                      <ChevronDown className={cn("size-4 shrink-0 text-ink/45 transition-transform duration-200 motion-reduce:transition-none", expanded && "rotate-180")} aria-hidden />
                    </button>
                    {expanded ? (
                      <ul className="mb-2 ml-5 border-l border-ink/10 pl-2">
                        {section.tools.map((tool) => (
                          <ToolRow key={tool.id} tool={tool} current={tool === current} />
                        ))}
                      </ul>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}

function Title({ children }: { children: React.ReactNode }) {
  return <h2 className="px-2 pt-1 pb-1.5 font-sans text-sm font-medium tracking-normal text-muted-foreground">{children}</h2>;
}

function ToolRow({ tool, current }: { tool: ToolDefinition; current: boolean }) {
  return (
    <li>
      <Link
        href={`/tools/${tool.slug}`}
        aria-current={current ? "page" : undefined}
        className={cn("pressable flex min-h-10 items-center gap-2.5 rounded-xl px-2 py-1 text-[15px] leading-tight font-medium", current ? "bg-signal/10 text-signal-ink" : "hover:bg-ink/[0.045]")}
      >
        <ToolIcon id={tool.id} className="size-8" />
        {tool.title}
      </Link>
    </li>
  );
}

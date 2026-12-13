"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Search, X } from "lucide-react";

import { StarTool, useMyTools } from "@/components/star-tool";
import { ToolIcon } from "@/components/tool-icon";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { change } from "@/lib/my-tools";
import { AREAS, areaForHash, knownTools, type AreaId } from "@/lib/tool-areas";
import { searchTools } from "@/lib/tool-search";
import { TOOLS, type ToolDefinition } from "@/lib/tools";
import { cn } from "@/lib/utils";

type Tab = "all" | "yours" | AreaId;

/**
 * Every tool, sorted by the job it does. The tabs narrow it to one kind of file and the box searches
 * everything. Addresses like /tools#security open the right kind and scroll to the group. Everything
 * is in the HTML from the start, so search engines see each link.
 */
export function ToolDirectory() {
  const hash = useSyncExternalStore(subscribeHash, readHash, () => "");
  // A pick only counts until the hash changes, so a footer link still wins.
  const [picked, setPicked] = useState<{ key: Tab; hash: string } | null>(null);
  const [query, setQuery] = useState("");
  const mine = useMyTools();
  const yours = useMemo(() => knownTools([...new Set([...mine.starred, ...mine.recent])]), [mine]);

  const target = areaForHash(hash);
  const tab: Tab = picked?.hash === hash ? picked.key : (target?.area ?? "all");

  const section = target?.section;
  const area = target?.area;
  useEffect(() => {
    // The other kinds are hidden by now, so the browser's own jump to the address is out of date.
    if (section) document.getElementById(section)?.scrollIntoView();
    else if (area) window.scrollTo({ top: 0 });
  }, [area, section, hash]);

  const needle = query.trim();
  const matches = useMemo(() => searchTools(needle), [needle]);
  const tabs: { key: Tab; label: string }[] = [
    { key: "all", label: "Everything" },
    ...(yours.length ? [{ key: "yours" as const, label: "Yours" }] : []),
    ...AREAS.map(({ id, title }) => ({ key: id, label: title })),
  ];

  return (
    <div>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="text-5xl leading-none font-bold sm:text-6xl">All {TOOLS.length} tools</h1>
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute top-1/2 left-4.5 size-5 -translate-y-1/2 text-ink/45" aria-hidden />
          <input
            type="search"
            value={query}
            autoComplete="off"
            aria-label="Find a tool"
            placeholder="Find a tool"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") setQuery("");
            }}
            className="float h-13 w-full rounded-full pr-12 pl-12 text-base text-ink placeholder:text-ink/55 [&::-webkit-search-cancel-button]:hidden"
          />
          {query ? (
            <button type="button" aria-label="Clear" onClick={() => setQuery("")} className="pressable absolute top-1/2 right-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-ink/60 hover:bg-ink/[0.06] hover:text-ink">
              <X className="size-4.5" aria-hidden />
            </button>
          ) : null}
        </div>
      </div>

      <div className="-mx-5 mt-7 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
        <SegmentedTabs
          label="Kinds of tools"
          items={tabs}
          value={needle ? null : tab}
          onChange={(key) => {
            setQuery("");
            setPicked({ key, hash });
          }}
        />
      </div>

      <div className="mt-6 space-y-5">
        {needle ? (
          <div className="float rounded-[1.75rem] p-4 sm:p-7">
            <p className="px-2 pb-3 text-muted-foreground" aria-live="polite">
              {matches.length
                ? `${matches.length} ${matches.length === 1 ? "tool matches" : "tools match"} “${needle}”.`
                : `No tool matches “${needle}”. Try a format like PDF, JPG or Word.`}
            </p>
            <ToolList tools={matches} wide />
          </div>
        ) : null}

        {yours.length ? (
          <div hidden={Boolean(needle) || tab !== "yours"} className="float rounded-[1.75rem] p-4 sm:p-7">
            <p className="px-2 pb-3 text-muted-foreground">Starred first, then the ones you used last. Kept in this browser only.</p>
            <ToolList tools={yours} wide />
            {mine.recent.length ? (
              <button type="button" onClick={() => change((now) => ({ ...now, recent: [] }))} className="pressable mt-4 px-2 text-sm text-muted-foreground underline underline-offset-4 hover:text-ink">
                Forget the tools I used
              </button>
            ) : null}
          </div>
        ) : null}

        {AREAS.map((area) => (
          <section
            key={area.id}
            id={area.id === "files" ? undefined : area.id}
            aria-labelledby={`area-${area.id}`}
            hidden={Boolean(needle) || (tab !== "all" && tab !== area.id)}
            className="float scroll-mt-24 rounded-[1.75rem] px-4 pt-6 pb-2 sm:px-8 sm:pt-8"
          >
            <h2 id={`area-${area.id}`} className="px-2 pb-5 text-4xl leading-none font-bold">
              {area.title}
            </h2>
            {area.sections.map((part) => (
              <section
                key={part.id}
                // A group shown in two areas keeps its address in the first.
                id={areaForHash(part.id)?.area === area.id ? part.id : undefined}
                aria-label={part.title}
                className="grid scroll-mt-20 gap-x-8 gap-y-2 border-t border-ink/8 py-5 lg:grid-cols-[11rem_minmax(0,1fr)] 2xl:grid-cols-[14rem_minmax(0,1fr)]"
              >
                <div className="px-2">
                  <h3 className="font-display text-xl leading-tight font-bold">{part.title}</h3>
                  <p className="mt-1 text-sm leading-snug text-muted-foreground">{part.description}</p>
                </div>
                <ToolList tools={part.tools} />
              </section>
            ))}
          </section>
        ))}
      </div>

      <p className="mt-8 text-muted-foreground">
        Doing several steps on many files?{" "}
        <Link href="/tools/workflow" className="font-semibold text-signal-ink underline underline-offset-4">
          Chain them in a workflow
        </Link>
      </p>
    </div>
  );
}

function ToolList({ tools, wide = false }: { tools: readonly ToolDefinition[]; wide?: boolean }) {
  return (
    <ul className={cn("grid grid-cols-3 gap-y-1 sm:grid-cols-2 sm:gap-x-2 md:grid-cols-3", wide && "xl:grid-cols-4")}>
      {tools.map((tool) => (
        <li key={tool.id} className="group/card relative">
          <Link href={`/tools/${tool.slug}`} title={tool.description} className="pressable flex h-full min-h-15 items-center gap-3 rounded-2xl px-2 py-1.5 hover:bg-ink/[0.04] max-sm:flex-col max-sm:gap-1.5 max-sm:px-0.5 max-sm:py-2.5 max-sm:text-center sm:pr-9">
            <ToolIcon id={tool.id} className="size-14 sm:size-12" />
            <span className="min-w-0 text-[13px] leading-tight font-semibold sm:text-base">{tool.title}</span>
          </Link>
          {/* Quiet until the tool is pointed at; phones star from the tool's own page. */}
          <StarTool
            tool={tool}
            icon
            className="absolute top-1/2 right-0.5 -translate-y-1/2 opacity-0 transition-opacity group-hover/card:opacity-100 focus-visible:opacity-100 aria-pressed:opacity-100 [@media(hover:none)]:not-aria-pressed:hidden"
          />
        </li>
      ))}
    </ul>
  );
}

function subscribeHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function readHash() {
  return window.location.hash.slice(1);
}

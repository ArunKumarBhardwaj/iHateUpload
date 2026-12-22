"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Search, X } from "lucide-react";

import { StarTool, useMyTools } from "@/components/star-tool";
import { ToolIcon } from "@/components/tool-icon";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { change } from "@/lib/my-tools";
import { knownTools } from "@/lib/tool-areas";
import { folderForHash, folders, type FolderId } from "@/lib/tool-folders";
import { searchTools } from "@/lib/tool-search";
import { TOOLS, type ToolDefinition } from "@/lib/tools";
import { cn } from "@/lib/utils";

type Tab = "all" | "yours" | FolderId;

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

  const target = folderForHash(hash);
  const tab: Tab = picked?.hash === hash ? picked.key : (target?.folder ?? "all");

  const section = target?.group;
  const area = target?.folder;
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
    ...folders.map(({ id, title }) => ({ key: id, label: title })),
  ];

  return (
    <div>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="text-3xl leading-tight font-bold">All {TOOLS.length} tools</h1>
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute top-1/2 left-4.5 size-4.5 -translate-y-1/2 text-ink/45" aria-hidden />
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
            className="h-11 w-full bg-secondary rounded-full pr-12 pl-12 text-base text-ink placeholder:text-ink/55 [&::-webkit-search-cancel-button]:hidden"
          />
          {query ? (
            <button type="button" aria-label="Clear" onClick={() => setQuery("")} className="pressable absolute top-1/2 right-1 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-ink/60 hover:bg-ink/[0.06] hover:text-ink">
              <X className="size-4.5" aria-hidden />
            </button>
          ) : null}
        </div>
      </div>

      <div className="-mx-5 mt-5 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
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
          <div className="pt-2">
            <p className="pb-3 text-muted-foreground" aria-live="polite">
              {matches.length
                ? `${matches.length} ${matches.length === 1 ? "tool matches" : "tools match"} “${needle}”.`
                : `No tool matches “${needle}”. Try a format like PDF, JPG or Word.`}
            </p>
            <ToolList tools={matches} wide />
          </div>
        ) : null}

        {yours.length ? (
          <div hidden={Boolean(needle) || tab !== "yours"} className="pt-2">
            <p className="pb-3 text-muted-foreground">Starred first, then the ones you used last. Kept in this browser only.</p>
            <ToolList tools={yours} wide />
            {mine.recent.length ? (
              <button type="button" onClick={() => change((now) => ({ ...now, recent: [] }))} className="pressable mt-4 px-2 text-sm text-muted-foreground underline underline-offset-4 hover:text-ink">
                Forget the tools I used
              </button>
            ) : null}
          </div>
        ) : null}

        {folders.map((folder) => (
          <section
            key={folder.id}
            id={folder.id}
            aria-labelledby={`folder-${folder.id}`}
            hidden={Boolean(needle) || (tab !== "all" && tab !== folder.id)}
            className="scroll-mt-24 pt-4"
          >
            <h2 id={`folder-${folder.id}`} className="pb-3 text-[1.375rem] leading-none font-bold">
              {folder.title}
            </h2>
            {folder.sections.map((group) => (
              <section
                key={group.id}
                id={group.id}
                aria-labelledby={`group-${group.id}`}
                className="grid scroll-mt-20 gap-x-8 gap-y-1 border-t border-ink/10 py-4 lg:grid-cols-[11rem_minmax(0,1fr)] 2xl:grid-cols-[14rem_minmax(0,1fr)]"
              >
                <h3 id={`group-${group.id}`} className="pt-3 text-[15px] leading-tight font-semibold">
                  {group.title}
                </h3>
                <ToolList tools={group.tools} />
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
    <ul className={cn("-mx-2 grid grid-cols-2 gap-x-2 md:grid-cols-3", wide && "xl:grid-cols-4")}>
      {tools.map((tool) => (
        <li key={tool.id} className="group/card relative">
          <Link href={`/tools/${tool.slug}`} title={tool.description} className="pressable flex h-full min-h-12 items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-ink/[0.04] sm:pr-9">
            <ToolIcon id={tool.id} className="size-6" />
            <span className="min-w-0 text-[15px] leading-tight font-medium">{tool.title}</span>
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

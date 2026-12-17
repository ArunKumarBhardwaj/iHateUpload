"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useId, useMemo, useRef, useState } from "react";
import { Menu, Search, X } from "lucide-react";

import { ToolBrowser } from "@/components/site-sidebar";
import { useMyTools } from "@/components/star-tool";
import { ToolIcon } from "@/components/tool-icon";
import { knownTools, POPULAR } from "@/lib/tool-areas";
import { searchTools } from "@/lib/tool-search";
import { TOOLS, type ToolDefinition } from "@/lib/tools";
import { cn } from "@/lib/utils";

/** The way around the site: the name, two links and search. The tools themselves live on /tools. */
export function SiteNav() {
  const pathname = usePathname();
  const drawer = useRef<HTMLDialogElement>(null);
  const [browsing, setBrowsing] = useState(false);
  const closeDrawer = () => drawer.current?.close();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  const show = () => {
    closeDrawer();
    if (!dialogRef.current?.open) dialogRef.current?.showModal();
    setOpen(true);
  };
  const close = () => dialogRef.current?.close();

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    // Cmd/Ctrl+K or "/" searches, unless "/" is being typed somewhere.
    const isK = event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey);
    const isSlash = event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey;
    if (!isK && !isSlash) return;
    const el = document.activeElement;
    if (isSlash && el instanceof HTMLElement && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) return;
    event.preventDefault();
    show();
  });
  useEffect(() => {
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const link = (href: string) =>
    cn(
      "pressable inline-flex h-11 items-center rounded-full px-3.5 text-[15px] font-medium hover:bg-ink/[0.05] sm:px-4",
      pathname === href && "bg-ink/[0.06]",
    );

  return (
    <header className="sticky top-0 z-40 border-b border-ink/10 bg-card font-sans text-ink">
      <nav aria-label="Main" className="flex h-16 items-center gap-0.5 px-2 sm:gap-1 sm:px-6">
        <button type="button" className="mr-1 grid size-10 shrink-0 place-items-center rounded-xl hover:bg-secondary lg:hidden"
          aria-label="Open toolbox" aria-haspopup="dialog" aria-expanded={browsing}
          onClick={() => { drawer.current?.showModal(); setBrowsing(true); }}>
          <Menu className="size-5" />
        </button>
        <Link href="/" aria-label="iHateUpload home" className="pressable mr-auto font-display text-[1.45rem] leading-none font-bold tracking-[-0.03em] sm:text-[1.6rem] lg:mr-0 lg:w-58">
          iHateUpload
        </Link>
        {/* Looks like the search box it opens, and starts where the page starts, beside the sidebar. */}
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={show}
          className="mr-auto ml-6 hidden h-11 w-full max-w-md items-center gap-3 rounded-full bg-secondary px-4.5 text-[15px] text-muted-foreground transition-colors hover:bg-surface lg:flex"
        >
          <Search className="size-[1.1rem]" aria-hidden />
          Search {TOOLS.length} tools
          <kbd className="ml-auto font-sans text-sm" aria-hidden>
            /
          </kbd>
        </button>
        <Link href="/tools" aria-current={pathname === "/tools" ? "page" : undefined} className={cn(link("/tools"), "max-[23rem]:hidden")}>
          All tools
        </Link>
        <Link href="/tools/workflow" aria-current={pathname === "/tools/workflow" ? "page" : undefined} className={cn(link("/tools/workflow"), "max-sm:hidden")}>
          Workflow
        </Link>
        <button type="button" aria-haspopup="dialog" aria-label="Search tools" onClick={show} className={cn(link(""), "gap-2 lg:hidden max-sm:w-11 max-sm:justify-center max-sm:px-0")}>
          <Search className="size-[1.1rem] max-sm:size-5" aria-hidden />
          <span className="max-sm:hidden">Search</span>
        </button>
      </nav>

      <dialog ref={drawer} aria-label="Toolbox" onClose={() => setBrowsing(false)}
        onClick={event => { if (event.target === event.currentTarget) closeDrawer(); }}
        className="m-0 h-dvh max-h-none w-[min(21rem,90vw)] max-w-none bg-card p-0 text-ink backdrop:bg-ink/35">
        {browsing && <ToolBrowser onClose={closeDrawer} />}
      </dialog>
      <dialog
        ref={dialogRef}
        aria-label="Search tools"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
        className="m-0 h-dvh max-h-none w-full max-w-none bg-transparent p-0 text-ink backdrop:bg-[#1b2a44]/35 sm:px-6 sm:pt-[12vh]"
      >
        {open ? <SearchPanel onClose={close} /> : null}
      </dialog>
    </header>
  );
}

function SearchPanel({ onClose }: { onClose: () => void }) {
  const id = useId();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const mine = useMyTools();
  const needle = query.trim();
  const yours = useMemo(() => knownTools([...new Set([...mine.starred, ...mine.recent])]).slice(0, 5), [mine]);
  const groups = needle
    ? [{ title: "Matches", tools: searchTools(needle, 12) }]
    : [
        { title: "Yours", tools: yours },
        { title: "Popular", tools: knownTools(POPULAR).filter((tool) => !yours.includes(tool)).slice(0, 8) },
      ].filter((group) => group.tools.length);
  const options = groups.flatMap((group) => group.tools);

  const go = (tool: ToolDefinition | undefined) => {
    if (!tool) return;
    router.push(`/tools/${tool.slug}`);
    onClose();
  };

  return (
    <div className="fade-in mx-auto flex h-full w-full flex-col overflow-hidden bg-card sm:h-auto sm:max-h-[70vh] sm:max-w-xl sm:rounded-[1.75rem] sm:shadow-[0_40px_90px_-30px_rgb(27_42_68/0.6)]">
      <div className="flex items-center gap-3 border-b border-ink/8 pr-2 pl-5">
        <Search className="size-5 shrink-0 text-ink/45" aria-hidden />
        <input
          type="search"
          // The person pressed Search, so the cursor belongs here.
          autoFocus
          value={query}
          autoComplete="off"
          placeholder="What do you need to do?"
          aria-label="Search tools"
          role="combobox"
          aria-expanded
          aria-controls={`${id}-list`}
          aria-activedescendant={options[active] ? `${id}-${options[active].id}` : undefined}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={(event) => {
            if (!options.length) return;
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              const next = (active + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;
              setActive(next);
              document.getElementById(`${id}-${options[next].id}`)?.scrollIntoView({ block: "nearest" });
            }
            if (event.key === "Enter") {
              // Closing hands focus back to the Search button, and this same key press would open it again.
              event.preventDefault();
              go(options[active]);
            }
          }}
          className="h-16 min-w-0 flex-1 bg-transparent text-lg text-ink outline-none! placeholder:text-ink/50 [&::-webkit-search-cancel-button]:hidden"
        />
        <button type="button" aria-label="Close search" onClick={onClose} className="pressable inline-flex size-11 shrink-0 items-center justify-center rounded-full text-ink/60 hover:bg-ink/[0.05] hover:text-ink">
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <div id={`${id}-list`} role="listbox" aria-label="Tools" className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2.5 pt-1">
        {needle && !options.length ? (
          <p className="px-3 py-6 text-muted-foreground">No tool matches “{needle}”. Try a format like PDF, JPG or Word.</p>
        ) : null}
        {groups.map((group) => (
          <div key={group.title} role="group" aria-label={group.title}>
            <p className="px-3 pt-3 pb-1 text-sm text-muted-foreground">{group.title}</p>
            {group.tools.map((tool) => {
              const on = options[active] === tool;
              return (
                <div key={tool.id} id={`${id}-${tool.id}`} role="option" aria-selected={on}>
                  <Link
                    href={`/tools/${tool.slug}`}
                    tabIndex={-1}
                    onClick={onClose}
                    className={cn("flex min-h-13 items-center gap-3.5 rounded-2xl px-3 py-1.5 leading-tight font-medium", on ? "bg-signal/10" : "hover:bg-ink/[0.04]")}
                  >
                    <ToolIcon id={tool.id} />
                    {tool.title}
                  </Link>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <p className="border-t border-ink/8 px-5 py-3 text-sm text-muted-foreground">
        <Link href="/tools" onClick={onClose} className="font-medium text-signal-ink underline-offset-4 hover:underline">
          See all {TOOLS.length} tools
        </Link>
      </p>
    </div>
  );
}

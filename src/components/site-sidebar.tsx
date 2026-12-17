"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeft, Blocks, ChevronRight, CodeXml, Files, FileText, Film, History,
  Images, LayoutGrid, PanelLeftClose, PanelLeftOpen, Search, Star, X,
} from "lucide-react";

import { StarTool, useMyTools } from "@/components/star-tool";
import { ToolIcon } from "@/components/tool-icon";
import { knownTools, POPULAR, relatedTools } from "@/lib/tool-areas";
import { filterFolder, folders } from "@/lib/tool-folders";
import { TOOLS, type ToolDefinition } from "@/lib/tools";
import { cn } from "@/lib/utils";

const icons = {
  pdf: FileText, images: Images, media: Film, files: Files,
  utilities: Blocks, text: CodeXml, starred: Star, recent: History,
};
type Destination = keyof typeof icons;
const row = "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] font-medium hover:bg-ink/5";
const control = "grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-secondary";
const heading = "px-3 pb-2 text-sm font-medium text-muted-foreground";

export function SiteSidebar() {
  return (
    <aside className="sticky top-16 z-20 hidden h-[calc(100dvh-4rem)] shrink-0 self-start border-r border-ink/10 bg-card lg:block max-[87.5rem]:group-has-data-panes/shell:hidden">
      <ToolBrowser />
    </aside>
  );
}

export function ToolBrowser({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const current = TOOLS.find(tool => pathname === `/tools/${tool.slug}`);
  const currentCategory = current && folders.find(folder => folder.tools.includes(current))?.id;
  const mine = useMyTools();
  const starred = knownTools(mine.starred);
  const recent = knownTools(mine.recent);
  const personal = [
    { id: "starred", title: "Starred", tools: starred, sections: [] },
    { id: "recent", title: "Recent", tools: recent, sections: [] },
  ] as const;
  const [active, setActive] = useState<Destination>();
  const [compact, setCompact] = useState(false);
  const panel = [...personal, ...folders].find(item => item.id === active);
  const root = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const mobile = !!onClose;
  const shortcuts = starred.length ? starred : current ? relatedTools(current, 5) : knownTools(POPULAR);
  const shortcutTitle = starred.length ? "Pinned here" : current ? "Related tools" : "Quick access";

  useLayoutEffect(() => {
    if (active && mobile) backButton.current?.focus({ preventScroll: true });
  }, [active, mobile]);

  useEffect(() => {
    if (!active || mobile) return;
    function dismiss(event: Event) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setActive(undefined);
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [active, mobile]);

  function back() {
    setActive(undefined);
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  }

  function navigate() {
    setActive(undefined);
    onClose?.();
  }

  function destination(item: { id: Destination; title: string; tools: readonly ToolDefinition[] }) {
    const Icon = icons[item.id];
    const selected = active === item.id;
    const here = !active && currentCategory === item.id;
    return (
      <button key={item.id} type="button" aria-label={item.title} title={compact ? item.title : undefined}
        aria-expanded={selected} aria-controls={selected ? panelId : undefined}
        onClick={event => {
          trigger.current = event.currentTarget;
          setActive(selected ? undefined : item.id);
        }}
        className={cn(row, compact && "justify-center", (selected || here) && "bg-signal/10 text-signal-ink hover:bg-signal/10")}>
        <Icon size={19} strokeWidth={1.75} aria-hidden />
        {!compact && <>
          <span className="flex-1">{item.title}</span>
          <ChevronRight size={15} className={selected ? "text-signal" : "text-ink/40"} aria-hidden />
        </>}
      </button>
    );
  }

  return (
    <nav ref={root} aria-label="Tools" className={cn("relative h-full", mobile ? "w-full" : compact ? "w-17" : "w-64")}
      onKeyDown={event => {
        if (event.key === "Escape" && active) {
          event.preventDefault();
          back();
        }
      }}>
      <div className={cn("flex h-full flex-col", mobile && active && "hidden")}>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 [scrollbar-width:thin]">
          <div className={cn("flex items-center", compact && "flex-col-reverse gap-2")}>
            <Link href="/tools" onNavigate={navigate} aria-label="All tools" title={compact ? "All tools" : undefined}
              className={cn(row, compact && "justify-center", pathname === "/tools" && !active && "bg-signal/10 text-signal-ink")}>
              <LayoutGrid size={19} strokeWidth={1.75} />
              {!compact && "All tools"}
            </Link>
            <button type="button" aria-label={mobile ? "Close toolbox" : compact ? "Expand sidebar" : "Collapse sidebar"}
              className={control} onClick={onClose ?? (() => setCompact(!compact))}>
              {mobile ? <X size={20} /> : compact ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            </button>
          </div>
          {personal.map(destination)}
          <div className="mt-3 border-t border-ink/10 pt-4">
            {!compact && <h2 className={heading}>Browse by category</h2>}
            {folders.map(destination)}
          </div>
          {!compact && (
            <div className="mt-4 border-t border-ink/10 pt-4">
              <h2 className={heading}>{shortcutTitle}</h2>
              <ToolList tools={shortcuts.slice(0, 5)} current={current} navigate={navigate} />
            </div>
          )}
        </div>
        {mobile && <Link href="/tools/workflow" onNavigate={navigate} className="border-t px-6 py-4 text-sm font-medium">Workflow</Link>}
      </div>
      {panel && (
        <section key={panel.id} id={panelId} aria-label={panel.title}
          className={cn("flex flex-col bg-card", mobile ? "h-full" : "absolute inset-y-3 left-full ml-2 w-[min(42rem,calc(100vw-18rem))] rounded-3xl border shadow-[0_12px_50px_-12px_rgba(27,42,68,0.28)]")}>
          <div className="flex items-center gap-2 px-4 pt-4 pb-3">
            {mobile && <button type="button" className={control} ref={backButton} aria-label="Back to categories" onClick={back}><ArrowLeft size={19} /></button>}
            <h2 className="mr-auto pl-1 font-display text-xl font-bold">{panel.title}</h2>
            <button type="button" className={control} aria-label={mobile ? "Close toolbox" : "Close category"} onClick={onClose ?? back}><X size={20} /></button>
          </div>
          <Category tools={panel.tools} sections={panel.sections} title={panel.title} current={current} navigate={navigate} mobile={mobile} />
        </section>
      )}
    </nav>
  );
}

type ListProps = {
  tools: readonly ToolDefinition[];
  current?: ToolDefinition;
  navigate: () => void;
};

function Category({ sections, title, mobile, ...props }: ListProps & {
  sections: readonly { id: string; title: string; tools: ToolDefinition[] }[];
  title: string;
  mobile: boolean;
}) {
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    // Leave the phone keyboard closed until the person chooses to type.
    if (!mobile) input.current?.focus({ preventScroll: true });
  }, [mobile]);
  const matches = filterFolder(props.tools, query);
  return <>
    <label className="mx-4 mb-3 flex items-center gap-2 rounded-xl bg-background px-3 focus-within:ring-2 focus-within:ring-signal">
      <Search className="size-4 shrink-0 text-muted-foreground" />
      <input ref={input} type="search" aria-label={`Filter ${title}`} placeholder={`Find in ${title}`} value={query}
        onChange={event => setQuery(event.target.value)} className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none lg:text-sm" />
    </label>
    <div key={query.trim()} className="min-h-0 overflow-y-auto overscroll-contain px-3 pb-4 [scrollbar-width:thin]">
      {!matches.length ? <p role="status" className="p-3 text-sm text-muted-foreground">
        {query.trim() ? "No matches here. Try a shorter name." : title === "Starred" ? "Use the star beside a tool to keep it here." : "Tools you use will appear here on this device."}
      </p> : query.trim() || sections.length <= 1 ? (
        <ToolList {...props} tools={matches} columns />
      ) : sections.map(section => (
        <div key={section.id} className="mt-3 border-t border-ink/10 pt-3 first:mt-0 first:border-0">
          <h3 className={heading}>{section.title}</h3>
          <ToolList {...props} tools={section.tools} columns />
        </div>
      ))}
    </div>
  </>;
}

function ToolList({ tools, current, navigate, columns }: ListProps & { columns?: boolean }) {
  return <ul className={cn(columns && "grid lg:grid-cols-2 lg:gap-x-3")}>
    {tools.map(tool => (
      <li key={tool.id} className={cn("group/toolrow flex items-center rounded-xl hover:bg-secondary", tool === current && "bg-signal/10 text-signal-ink")}>
        <Link href={`/tools/${tool.slug}`} prefetch={false} onNavigate={navigate} aria-current={tool === current ? "page" : undefined}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1 text-sm leading-tight font-medium">
          <ToolIcon id={tool.id} className="size-8" />
          {tool.title}
        </Link>
        <StarTool tool={tool} icon className="shrink-0 lg:opacity-0 lg:group-hover/toolrow:opacity-100 lg:focus-visible:opacity-100 lg:aria-pressed:opacity-100" />
      </li>
    ))}
  </ul>;
}

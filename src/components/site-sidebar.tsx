"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ChevronDown, ChevronRight, Coffee, History, LayoutGrid, PanelLeftClose, PanelLeftOpen, Search, Star, X } from "lucide-react";

import { FOLDER_ICON } from "@/components/folder-icons";
import { StarTool, useMyTools } from "@/components/star-tool";
import { ToolIcon } from "@/components/tool-icon";
import { COFFEE_URL } from "@/lib/site";
import { knownTools } from "@/lib/tool-areas";
import { filterFolder, folders, type FolderGroup } from "@/lib/tool-folders";
import { TOOLS, type ToolDefinition } from "@/lib/tools";
import { cn } from "@/lib/utils";

const icons = { ...FOLDER_ICON, starred: Star, recent: History };
type Destination = keyof typeof icons;
const row = "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] font-medium hover:bg-ink/5";
const control = "grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-ink/5";

export function SiteSidebar() {
  return (
    <aside className="sticky top-16 z-20 hidden h-[calc(100dvh-4rem)] shrink-0 self-start frame lg:block max-[87.5rem]:group-has-data-panes/shell:hidden">
      <ToolBrowser />
    </aside>
  );
}

type Panel = { id: Destination; title: string; tools: readonly ToolDefinition[]; sections: readonly FolderGroup[] };

/**
 * One column, one question at a time: the kind of file, then the job, then the tool. Nothing opens over
 * the page, and a tool's own category and job are already open when its page loads.
 */
export function ToolBrowser({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const current = TOOLS.find(tool => pathname === `/tools/${tool.slug}`);
  const mine = useMyTools();
  const starred = knownTools(mine.starred);
  const personal: Panel[] = [
    { id: "starred", title: "Starred", tools: starred, sections: [] },
    { id: "recent", title: "Recent", tools: knownTools(mine.recent), sections: [] },
  ];
  const panels: Panel[] = [...personal, ...folders];
  // What the person opened counts until they move to a tool that is not in it.
  const [picked, setPicked] = useState<{ id: Destination | null; path: string }>();
  const [compact, setCompact] = useState(false);
  const root = useRef<HTMLElement>(null);
  const mobile = !!onClose;

  const chosen = panels.find(panel => panel.id === picked?.id);
  const stays = picked && (picked.path === pathname || (current && chosen?.tools.includes(current)));
  const own = current && folders.find(folder => folder.tools.includes(current));
  const panel = compact ? undefined : stays ? chosen : own;

  function show(id: Destination | null) {
    const from = panel?.id;
    setCompact(false);
    setPicked({ id, path: pathname });
    // The button that was pressed is gone, so the keyboard follows to its counterpart.
    requestAnimationFrame(() => {
      root.current?.querySelector<HTMLElement>(id ? "[data-back]" : `[data-open="${from}"]`)?.focus({ preventScroll: true });
    });
  }

  function destination(item: Panel) {
    const Icon = icons[item.id];
    return (
      <button key={item.id} type="button" data-open={item.id} aria-label={item.title} title={compact ? item.title : undefined}
        onClick={() => show(item.id)}
        className={cn(row, compact && "justify-center", own?.id === item.id && "font-semibold text-signal-ink")}>
        <Icon size={19} strokeWidth={1.75} aria-hidden />
        {!compact && <>
          <span className="flex-1">{item.title}</span>
          {item.tools.length > 0 && <span className="text-sm text-muted-foreground tabular-nums">{item.tools.length}</span>}
          <ChevronRight size={15} className="text-ink/40" aria-hidden />
        </>}
      </button>
    );
  }

  const toggle = (
    <button type="button" aria-label={mobile ? "Close toolbox" : compact ? "Expand sidebar" : "Collapse sidebar"}
      className={control} onClick={onClose ?? (() => setCompact(!compact))}>
      {mobile ? <X size={20} /> : compact ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
    </button>
  );

  return (
    <nav ref={root} aria-label="Tools" className={cn("flex h-full flex-col", mobile ? "w-full" : compact ? "w-17" : "w-64")}
      onKeyDown={event => {
        if (event.key === "Escape" && panel) {
          event.preventDefault();
          event.stopPropagation();
          show(null);
        }
      }}>
      {panel ? (
        <Category key={panel.id} panel={panel} current={current} navigate={onClose} back={() => show(null)} toggle={toggle} />
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 [scrollbar-width:thin]">
          <div className={cn("flex items-center", compact && "flex-col-reverse gap-2")}>
            <Link href="/tools" onNavigate={onClose} aria-label="All tools" title={compact ? "All tools" : undefined}
              className={cn(row, compact && "justify-center", pathname === "/tools" && "bg-card text-signal-ink hover:bg-card")}>
              <LayoutGrid size={19} strokeWidth={1.75} />
              {!compact && "All tools"}
            </Link>
            {toggle}
          </div>
          <div className="mt-2">{folders.map(destination)}</div>
          <div className="mt-4 border-t border-ink/10 pt-4">{personal.map(destination)}</div>
          {!compact && starred.length > 0 && (
            <div className="mt-4 border-t border-ink/10 pt-4">
              <h2 className="px-3 pb-1.5 text-sm font-semibold text-ink">Pinned</h2>
              <ToolList tools={starred.slice(0, 6)} current={current} navigate={onClose} />
            </div>
          )}
        </div>
      )}
      {mobile && <Link href="/tools/workflow" onNavigate={onClose} className="border-t border-ink/10 px-6 py-4 text-sm font-medium">Workflow</Link>}
      <div className="border-t border-ink/10 px-3 py-2">
        <a href={COFFEE_URL} target="_blank" rel="noopener" aria-label="Buy me a coffee (opens in a new tab)" title={compact ? "Buy me a coffee" : undefined}
          className={cn(row, compact && "justify-center")}>
          <Coffee size={19} strokeWidth={1.75} className="text-signal-ink" aria-hidden />
          {!compact && "Buy me a coffee"}
        </a>
      </div>
    </nav>
  );
}

type ListProps = { tools: readonly ToolDefinition[]; current?: ToolDefinition; navigate?: () => void };

function Category({ panel, back, toggle, ...props }: Omit<ListProps, "tools"> & { panel: Panel; back: () => void; toggle: ReactNode }) {
  const [query, setQuery] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const { title, tools, sections } = panel;
  const matches = filterFolder(tools, query);
  const own = sections.find(section => props.current && section.tools.includes(props.current))?.id;
  // One job open at a time, so the others stay in reach. Moving to a tool in another job opens that one.
  const [picked, setPicked] = useState<{ id: string | null; own?: string }>();
  const open = picked && picked.own === own ? picked.id : own;

  // Arrive with the tool you are on in view, without moving the page itself.
  useLayoutEffect(() => {
    const box = list.current;
    const here = box?.querySelector<HTMLElement>('[aria-current="page"]');
    if (box && here) box.scrollTop += here.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 3;
  }, []);

  return (
    <div className="slide-in flex min-h-0 flex-1 flex-col">
      <div className="px-3 pt-4 pb-3">
        <div className="flex items-center">
          <button type="button" data-back onClick={back} aria-label="Back to all categories" className={cn(row, "gap-2 px-2 font-display text-lg font-bold")}>
            <ArrowLeft size={18} aria-hidden />
            {title}
          </button>
          {toggle}
        </div>
        {tools.length > 8 && (
          <label className="mt-2 flex items-center gap-2 rounded-xl bg-card px-3 focus-within:ring-2 focus-within:ring-signal">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <input type="search" aria-label={`Find in ${title}`} placeholder={`Find in ${title}`} value={query} onChange={event => setQuery(event.target.value)}
              className="h-10 min-w-0 flex-1 bg-transparent text-base outline-none lg:text-sm" />
          </label>
        )}
      </div>
      <div ref={list} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-6 [scrollbar-width:thin]">
        {!matches.length ? (
          <p role="status" className="px-3 text-sm leading-relaxed text-muted-foreground">
            {query.trim() ? "No matches here. Try a shorter name." : title === "Starred" ? "Use the star beside a tool to keep it here." : "Tools you use will appear here on this device."}
          </p>
        ) : query.trim() || sections.length <= 1 ? (
          <ToolList {...props} tools={matches} />
        ) : (
          <>
            {sections.map(section => {
              const shown = section.id === open;
              return (
                <section key={section.id} aria-label={section.title}>
                  <h3>
                    <button type="button" aria-expanded={shown} onClick={() => setPicked({ id: shown ? null : section.id, own })}
                      className={cn(row, "gap-2 lg:min-h-10", shown && "font-semibold")}>
                      <span className="flex-1">{section.title}</span>
                      <span className="text-sm font-normal text-muted-foreground tabular-nums">{section.tools.length}</span>
                      <ChevronDown size={15} className={cn("text-ink/40 transition-transform duration-150 motion-reduce:transition-none", !shown && "-rotate-90")} aria-hidden />
                    </button>
                  </h3>
                  {shown && <div className="pb-3"><ToolList {...props} tools={section.tools} /></div>}
                </section>
              );
            })}
            <Link href={`/tools#${panel.id}`} onNavigate={props.navigate} className="mt-3 flex min-h-11 items-center border-t border-ink/10 px-3 pt-3 text-sm font-semibold text-signal-ink underline-offset-4 hover:underline">
              See all {tools.length} on one page
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

function ToolList({ tools, current, navigate }: ListProps) {
  return <ul>
    {tools.map(tool => (
      <li key={tool.id} className={cn("group/toolrow flex items-center rounded-xl hover:bg-ink/5", tool === current && "bg-card text-signal-ink hover:bg-card")}>
        <Link href={`/tools/${tool.slug}`} prefetch={false} onNavigate={navigate} aria-current={tool === current ? "page" : undefined}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-xl px-3 py-1 text-[15px] leading-tight font-medium lg:min-h-9 lg:text-sm">
          <ToolIcon id={tool.id} className="size-6" />
          {tool.title}
        </Link>
        <StarTool tool={tool} icon className="shrink-0 lg:opacity-0 lg:group-hover/toolrow:opacity-100 lg:focus-visible:opacity-100 lg:aria-pressed:opacity-100" />
      </li>
    ))}
  </ul>;
}

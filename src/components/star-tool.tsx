"use client";

import { useRef, useSyncExternalStore, type ReactNode } from "react";
import { Star } from "lucide-react";

import { change, NONE, snapshot, subscribe, withStar, withUse, type MyTools } from "@/lib/my-tools";
import type { ToolDefinition } from "@/lib/tools";
import { cn } from "@/lib/utils";

export function useMyTools(): MyTools {
  return useSyncExternalStore(subscribe, snapshot, () => NONE);
}

/** Standalone editors have no file job to mark their first use. */
export function EditorUse({ id, children }: { id: ToolDefinition["id"]; children: ReactNode }) {
  const used = useRef(false);
  function remember() {
    if (used.current) return;
    used.current = true;
    change(mine => withUse(mine, id));
  }

  return (
    <div className="contents" onInputCapture={remember} onClickCapture={event => {
      if (event.target instanceof Element && event.target.closest("button")) remember();
    }}>
      {children}
    </div>
  );
}

/** Keeps a tool in the person's own list on the home page. `icon` is the small one on a card. */
export function StarTool({
  tool,
  icon = false,
  className,
}: {
  tool: Pick<ToolDefinition, "id" | "title">;
  icon?: boolean;
  className?: string;
}) {
  const on = useMyTools().starred.includes(tool.id);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`Star ${tool.title}`}
      onClick={() => change((mine) => withStar(mine, tool.id))}
      className={cn(
        "pressable inline-flex items-center justify-center rounded-full",
        icon
          ? "size-8 text-ink/45 hover:bg-ink/[0.06] hover:text-ink"
          : "h-10 gap-2 bg-ink/[0.05] px-4 text-sm font-medium text-ink hover:bg-ink/[0.08]",
        className,
      )}
    >
      <Star className={cn("size-4", on && "fill-[#e5a50a] text-[#b98208]")} aria-hidden />
      {/* On a phone the star alone has to do; there is no room beside the title. */}
      {icon ? null : <span className="max-sm:hidden">{on ? "Starred" : "Star"}</span>}
    </button>
  );
}

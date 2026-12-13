import Link from "next/link";

import { ToolIcon } from "@/components/tool-icon";
import type { ToolDefinition } from "@/lib/tools";
import { cn } from "@/lib/utils";

/** A phone shows the drawing and the name in a row; wider cards add the description. */
export function ToolCard({ tool, compact = false }: { tool: ToolDefinition; compact?: boolean }) {
  return (
    <Link
      href={`/tools/${tool.slug}`}
      className={cn("float pressable lift flex min-h-14 flex-row items-center gap-2.5 rounded-2xl p-2.5 sm:flex-col sm:items-start sm:gap-0 sm:rounded-[1.5rem]", compact ? "sm:p-4" : "sm:p-5")}
    >
      <ToolIcon id={tool.id} className={cn("size-11", compact ? "sm:size-12" : "sm:size-16")} />
      <span className="min-w-0 text-sm leading-tight font-semibold text-ink sm:mt-3 sm:text-base">{tool.title}</span>
      <span className="mt-1 line-clamp-2 hidden text-sm leading-snug text-muted-foreground sm:block">{tool.description}</span>
    </Link>
  );
}

export function ToolCardGrid({ tools, compact }: { tools: readonly ToolDefinition[]; compact?: boolean }) {
  return (
    <div className={cn("grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3", compact ? "lg:grid-cols-3" : "lg:grid-cols-4")}>
      {tools.map((tool) => (
        <ToolCard key={tool.id} tool={tool} compact={compact} />
      ))}
    </div>
  );
}

import Link from "next/link";

import { ToolIcon } from "@/components/tool-icon";
import type { ToolDefinition } from "@/lib/tools";

/** A phone shows the drawing and the name in a row; wider cards add the description. */
export function ToolCard({ tool }: { tool: ToolDefinition }) {
  return (
    <Link
      href={`/tools/${tool.slug}`}
      className="float pressable flex min-h-14 flex-row items-center gap-2.5 rounded-2xl p-2.5 hover:border-ink/30 sm:flex-col sm:items-start sm:gap-0 sm:p-4"
    >
      <ToolIcon id={tool.id} className="size-7" />
      <span className="min-w-0 text-sm leading-tight font-semibold text-ink sm:mt-3 sm:text-base">{tool.title}</span>
      <span className="mt-1 line-clamp-2 text-sm leading-snug text-muted-foreground max-sm:hidden">{tool.description}</span>
    </Link>
  );
}

export function ToolCardGrid({ tools }: { tools: readonly ToolDefinition[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
      {tools.map((tool) => (
        <ToolCard key={tool.id} tool={tool} />
      ))}
    </div>
  );
}

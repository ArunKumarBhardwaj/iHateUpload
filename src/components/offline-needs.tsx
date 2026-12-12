import { NEEDS_META, offlineNeeds } from "@/lib/offline/needs";
import type { ToolDefinition } from "@/lib/tools";

/** Tells the service worker which data files to keep with this page for offline use. */
export function OfflineNeeds({ tool }: { tool: Pick<ToolDefinition, "id" | "accept"> }) {
  return <meta name={NEEDS_META} content={offlineNeeds(tool).join(" ")} />;
}

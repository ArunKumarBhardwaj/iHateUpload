import { AREAS, knownTools } from "./tool-areas";
import { searchTools } from "./tool-search";
import type { ToolDefinition, ToolId } from "./tools";

const textTools: ToolId[] = [
  "markdown-editor", "word-counter", "text-case-converter", "json-formatter",
  "base64-converter", "diff-checker", "jwt-decoder", "regex-tester",
];

const [files, utilities] = AREAS.find(area => area.id === "files")!.sections;

export const folders = ([
  ...AREAS.filter(area => area.id !== "files"),
  { id: "files", title: files.title, sections: [files] },
  { id: "utilities", title: utilities.title, sections: [
    { ...utilities, tools: utilities.tools.filter(tool => !textTools.includes(tool.id)) },
  ] },
  { id: "text", title: "Code & text", sections: [
    { id: "text", title: "Code & text", tools: knownTools(textTools) },
  ] },
] as const).map(folder => ({ ...folder, tools: folder.sections.flatMap(section => section.tools) }));

export function filterFolder(tools: readonly ToolDefinition[], query: string) {
  if (!query.trim()) return tools;
  return searchTools(query).filter(tool => tools.includes(tool));
}

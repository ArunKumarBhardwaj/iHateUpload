import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { TOOLS } from "@/lib/tools";

// Stacked `case` labels fall through silently, so a tool can end up running
// another tool's code with no type error. Read the switch the way JavaScript
// runs it: an empty case goes on to the next case that has statements.
function routes(): { map: Map<string, string>; stacked: Record<string, string[]> } {
  const path = new URL("./run-tool.ts", import.meta.url);
  const file = ts.createSourceFile("run-tool.ts", readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true);
  let sw: ts.SwitchStatement | undefined;
  const find = (node: ts.Node) => {
    if (!sw && ts.isSwitchStatement(node) && node.expression.getText(file) === "id") sw = node;
    else ts.forEachChild(node, find);
  };
  find(file);
  if (!sw) throw new Error("runTool has no switch on id");

  const out = new Map<string, string>();
  const stacked: Record<string, string[]> = {};
  let waiting: string[] = [];
  for (const clause of sw.caseBlock.clauses) {
    if (!ts.isCaseClause(clause)) continue;
    waiting.push((clause.expression as ts.StringLiteral).text);
    if (clause.statements.length === 0) continue;
    const called = new Set<string>();
    const walk = (node: ts.Node) => {
      if (ts.isCallExpression(node)) {
        const name = ts.isPropertyAccessExpression(node.expression)
          ? node.expression.name.text
          : ts.isIdentifier(node.expression)
            ? node.expression.text
            : "";
        if (name && name !== "then" && name !== "import") called.add(name);
      }
      ts.forEachChild(node, walk);
    };
    clause.statements.forEach(walk);
    const editor = clause.statements.some(ts.isThrowStatement);
    const target = editor ? "(opens its own editor)" : [...called].sort().join("+") || "(none)";
    for (const id of waiting) out.set(id, target);
    if (waiting.length > 1) stacked[waiting[0]] = [...waiting];
    waiting = [];
  }
  return { map: out, stacked };
}

describe("runTool routing", () => {
  const { map, stacked } = routes();

  test("every tool reaches a processor", () => {
    for (const tool of TOOLS) {
      expect([tool.id, map.get(tool.id)]).not.toEqual([tool.id, "(none)"]);
    }
  });

  test("video edits run the video engine, not a GIF or picture tool", () => {
    for (const id of ["trim-video", "compress-video", "convert-video", "crop-video", "resize-video", "rotate-video"]) {
      expect([id, map.get(id)]).toEqual([id, "processMedia"]);
    }
  });

  test("only these tools share a case, and each processor tells them apart", () => {
    // A change here means a new fall-through. Add a group only after checking
    // that its processor reads the tool id or the tool's own options.
    expect(stacked).toEqual(STACKED);
  });
});

const STACKED: Record<string, string[]> = {
  // Editors: the case throws "open this tool directly".
  "receipt-generator": [
    "receipt-generator",
    "file-inspector",
    "markdown-editor",
    "gradient-generator",
    "json-formatter",
    "base64-converter",
    "diff-checker",
    "jwt-decoder",
    "text-case-converter",
    "background-remover",
    "image-upscaler",
    "barcode-generator",
    "base64-to-image",
    "pdf-studio",
    "social-image-maker",
    "collage-maker",
    "word-counter",
    "regex-tester",
    "password-generator",
    "resume-builder",
    "invoice-generator",
    "csv-studio",
    "color-picker",
    "qr-generator",
  ],
  // Editors: the case throws "open this tool directly".
  "image-to-text": [
    "image-to-text",
    "image-to-excel",
    "signature-generator",
    "passport-photo",
  ],
  // Any picture type becomes PDF pages; the file decides.
  "image-to-pdf": [
    "image-to-pdf",
    "png-to-pdf",
    "heic-to-pdf",
    "tiff-to-pdf",
    "svg-to-pdf",
    "gif-to-pdf",
    "bmp-to-pdf",
  ],
  // processAnnotatePdf reads the stamp settings each tool sets.
  "watermark-pdf": [
    "watermark-pdf",
    "page-numbers",
    "bates-numbering",
  ],
  // processDocToPdf goes by the file type.
  "html-to-pdf": [
    "html-to-pdf",
    "epub-to-pdf",
  ],
  // processToExcel is given the tool id.
  "csv-to-excel": [
    "csv-to-excel",
    "json-to-excel",
  ],
  // checkFiles is given the tool id.
  "file-compare": [
    "file-compare",
    "duplicate-files",
  ],
  // processMedia goes by the options kind; each tool has its own.
  "trim-video": [
    "trim-video",
    "compress-video",
    "convert-video",
    "crop-video",
    "resize-video",
    "rotate-video",
    "change-video-speed",
    "video-to-gif",
    "video-to-images",
    "video-to-mp3",
    "convert-audio",
    "trim-audio",
    "join-audio",
    "change-audio-volume",
    "change-audio-speed",
    "remove-silence",
    "reverse-audio",
  ],
};

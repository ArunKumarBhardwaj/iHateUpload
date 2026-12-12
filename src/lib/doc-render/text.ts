/** Plain text to blocks: one paragraph per line, spaces and tabs kept, nothing read as markup. */
import type { Block, InlineStyle, Para } from "../word-to-pdf/model";
import type { DocConvertOptions } from "./options";

export function textToBlocks(source: string, o: Pick<DocConvertOptions, "font" | "fontSize" | "lineSpacing">): Block[] {
  const style: InlineStyle = {
    bold: false,
    italic: false,
    underline: false,
    strike: false,
    size: o.fontSize,
    family: o.font,
  };
  const blocks: Block[] = [];
  source
    .replace(/^﻿/, "")
    .replace(/\r\n?/g, "\n")
    .split("\f")
    .forEach((page, i) => {
      // Old printouts mark page ends with a form feed.
      if (i) blocks.push({ kind: "pagebreak" });
      for (const raw of page.split("\n")) {
        const line = raw
          .replace(/\t/g, "    ")
          .replace(/[\u0000-\u0008\u000b-\u001f]/g, "")
          // Indents and columns made of spaces survive layout as fixed spaces;
          // the last one of a run stays normal, so long lines still wrap there.
          .replace(/^ +| +(?= )/g, (run) => "\u00a0".repeat(run.length));
        const para: Para = {
          kind: "para",
          inlines: [{ kind: "text", text: line || " ", style }],
          align: "left",
          heading: 0,
          indent: 0,
          base: { size: o.fontSize, family: o.font },
          spacing: { before: 0, after: 0, line: { kind: "mult", v: o.lineSpacing } },
        };
        blocks.push(para);
      }
    });
  return blocks;
}

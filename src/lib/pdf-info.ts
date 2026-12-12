/** Reads a PDF's insides into a plain report: versions, fonts, pictures, scripts, links, what takes the space. */
import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFRawStream,
  PDFStream,
  PDFString,
  type PDFObject,
} from "@cantoo/pdf-lib";

import { PAPER, PAPER_TITLES, PT_PER_MM } from "@/lib/page-tools/geometry";
import { readMetadata } from "@/lib/pdf-meta";
import { probeLock, unlockPdfBytes, WrongPasswordError } from "@/lib/unlock";
import { formatBytes } from "@/lib/utils";

export type PdfInfo = {
  version: string;
  bytes: number;
  pages: number;
  sizes: { label: string; count: number }[];
  lock: "open" | "restricted";
  meta: { label: string; value: string }[];
  fonts: { name: string; type: string; embedded: boolean }[];
  images: number;
  links: string[];
  attachments: number;
  formFields: number;
  signatures: number;
  scripts: boolean;
  tagged: boolean;
  space: { label: string; bytes: number }[];
};

function nameOf(value: PDFObject | undefined): string {
  return value instanceof PDFName ? value.decodeText() : "";
}

function textOf(value: PDFObject | undefined): string {
  return value instanceof PDFString || value instanceof PDFHexString ? value.decodeText() : "";
}

function sizeLabel(width: number, height: number): string {
  const [short, long] = width < height ? [width, height] : [height, width];
  const way = Math.abs(width - height) < 1 ? "square" : width < height ? "portrait" : "landscape";
  const paper = (Object.keys(PAPER) as (keyof typeof PAPER)[]).find(
    (id) => Math.abs(PAPER[id][0] - short) < 3 && Math.abs(PAPER[id][1] - long) < 3,
  );
  const mm = `${Math.round(width / PT_PER_MM)} × ${Math.round(height / PT_PER_MM)} mm`;
  return paper ? `${PAPER_TITLES[paper]} ${way} (${mm})` : `${mm} ${way}`;
}

export async function readPdfInfo(input: Uint8Array): Promise<PdfInfo> {
  const lock = await probeLock(input);
  if (lock === "password") throw new WrongPasswordError();
  const version = /%PDF-(\d\.\d)/.exec(new TextDecoder("latin1").decode(input.subarray(0, 1024)))?.[1];
  // Sizes and strings only mean something once decrypted.
  const bytes = lock === "restricted" ? await unlockPdfBytes(input, "") : input;
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const { context, catalog } = doc;

  const sizes = new Map<string, number>();
  for (const page of doc.getPages()) {
    const box = page.getCropBox();
    const turned = page.getRotation().angle % 180 !== 0;
    const label = turned ? sizeLabel(box.height, box.width) : sizeLabel(box.width, box.height);
    sizes.set(label, (sizes.get(label) ?? 0) + 1);
  }

  const fonts = new Map<string, PdfInfo["fonts"][number]>();
  const links = new Set<string>();
  const space = { Pictures: 0, Fonts: 0, "Page content": 0, Attachments: 0, Other: 0 };
  let images = 0;
  let attachments = 0;
  let formFields = 0;
  let signatures = 0;
  let scripts = false;

  const contentRefs = new Set<string>();
  for (const page of doc.getPages()) {
    const raw = page.node.get(PDFName.of("Contents"));
    const list = context.lookup(raw);
    if (list instanceof PDFArray) for (const ref of list.asArray()) contentRefs.add(ref.toString());
    else if (raw) contentRefs.add(raw.toString());
  }
  const fontFiles = new Set<string>();

  const isEmbedded = (font: PDFDict): boolean => {
    if (nameOf(font.lookup(PDFName.of("Subtype"))) === "Type3") return true;
    const kids = font.lookup(PDFName.of("DescendantFonts"));
    if (kids instanceof PDFArray) {
      const kid = kids.lookup(0);
      return kid instanceof PDFDict && isEmbedded(kid);
    }
    const descriptor = font.lookup(PDFName.of("FontDescriptor"));
    if (!(descriptor instanceof PDFDict)) return false;
    return ["FontFile", "FontFile2", "FontFile3"].some((key) => descriptor.has(PDFName.of(key)));
  };

  // Dictionaries nest inside each other; references are skipped because the outer loop reaches them.
  const visit = (object: PDFObject | undefined) => {
    if (object instanceof PDFArray) {
      for (const item of object.asArray()) visit(item);
      return;
    }
    const dict = object instanceof PDFStream ? object.dict : object instanceof PDFDict ? object : null;
    if (!dict) return;
    const type = nameOf(dict.lookup(PDFName.of("Type")));
    const subtype = nameOf(dict.lookup(PDFName.of("Subtype")));
    if (type === "Font" && !subtype.startsWith("CIDFont")) {
      const base = nameOf(dict.lookup(PDFName.of("BaseFont"))) || "(drawn letters)";
      const name = base.replace(/^[A-Z]{6}\+/, "");
      fonts.set(`${name}|${subtype}`, { name, type: subtype, embedded: isEmbedded(dict) });
    }
    if (type === "FontDescriptor") {
      for (const key of ["FontFile", "FontFile2", "FontFile3"]) {
        const ref = dict.get(PDFName.of(key));
        if (ref) fontFiles.add(ref.toString());
      }
    }
    if (type === "Filespec" && dict.has(PDFName.of("EF"))) attachments++;
    const action = nameOf(dict.lookup(PDFName.of("S")));
    if (action === "JavaScript" || dict.has(PDFName.of("JS"))) scripts = true;
    if (action === "URI") {
      const uri = textOf(dict.lookup(PDFName.of("URI")));
      if (uri) links.add(uri);
    }
    const field = nameOf(dict.lookup(PDFName.of("FT")));
    if (field) {
      formFields++;
      if (field === "Sig" && dict.has(PDFName.of("V"))) signatures++;
    }
    for (const [, value] of dict.entries()) visit(value);
  };
  for (const [, object] of context.enumerateIndirectObjects()) visit(object);

  for (const [ref, object] of context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFRawStream)) continue;
    const size = object.getContentsSize();
    const type = nameOf(object.dict.lookup(PDFName.of("Type")));
    if (nameOf(object.dict.lookup(PDFName.of("Subtype"))) === "Image") {
      images++;
      space.Pictures += size;
    } else if (fontFiles.has(ref.toString())) space.Fonts += size;
    else if (contentRefs.has(ref.toString())) space["Page content"] += size;
    else if (type === "EmbeddedFile") space.Attachments += size;
    else space.Other += size;
  }

  const meta = readMetadata(doc);
  const mark = catalog.lookup(PDFName.of("MarkInfo"));
  return {
    version: nameOf(catalog.lookup(PDFName.of("Version"))) || version || "unknown",
    bytes: input.length,
    pages: doc.getPageCount(),
    sizes: [...sizes].map(([label, count]) => ({ label, count })),
    lock,
    meta: (
      [
        ["Title", meta.title],
        ["Author", meta.author],
        ["Subject", meta.subject],
        ["Keywords", meta.keywords],
        ["Made with", meta.creator],
        ["Written by", meta.producer],
        ["Created", meta.created],
        ["Changed", meta.modified],
      ] as [string, string][]
    )
      .filter(([, value]) => value)
      .map(([label, value]) => ({ label, value: value.replace("T", " ") })),
    fonts: [...fonts.values()].sort((a, b) => a.name.localeCompare(b.name)),
    images,
    links: [...links].sort(),
    attachments,
    formFields,
    signatures,
    scripts,
    tagged: mark instanceof PDFDict && mark.lookup(PDFName.of("Marked"))?.toString() === "true",
    space: Object.entries(space)
      .filter(([, size]) => size > 0)
      .map(([label, size]) => ({ label, bytes: size }))
      .sort((a, b) => b.bytes - a.bytes),
  };
}

const yes = (value: boolean) => (value ? "Yes" : "No");

export function pdfInfoReport(name: string, info: PdfInfo): string {
  const lines: string[] = [name, ""];
  const section = (title: string, rows: string[]) => {
    if (rows.length) lines.push(title.toUpperCase(), ...rows, "");
  };
  section("Document", [
    `Size: ${formatBytes(info.bytes)}`,
    `Pages: ${info.pages}`,
    `PDF version: ${info.version}`,
    `Restrictions: ${info.lock === "restricted" ? "Yes, copying or editing is limited" : "None"}`,
  ]);
  section("Page sizes", info.sizes.map(({ label, count }) => `${label}: ${count} page${count === 1 ? "" : "s"}`));
  section("Properties", info.meta.map(({ label, value }) => `${label}: ${value}`));
  section("What is inside", [
    `Pictures: ${info.images}`,
    `Form fields: ${info.formFields}`,
    `Digital signatures: ${info.signatures}`,
    `Attached files: ${info.attachments}`,
    `JavaScript: ${yes(info.scripts)}`,
    `Tagged for screen readers: ${yes(info.tagged)}`,
  ]);
  section(
    "Fonts",
    info.fonts.map((f) => `${f.name} (${f.type}), ${f.embedded ? "embedded" : "not embedded"}`),
  );
  section("Web links", info.links);
  section(
    "What takes the space",
    info.space.map(({ label, bytes }) => `${label}: ${formatBytes(bytes)} (${Math.round((bytes / info.bytes) * 100)}%)`),
  );
  return lines.join("\n").trim();
}

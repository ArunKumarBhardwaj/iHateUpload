import { pageSpec, renderFlow, type FlowOptions } from "./doc-render/flow";
import type { Inline, Para } from "./word-to-pdf/model";

export const blankEntry = { location: "", summary: "", title: "", organization: "", dates: "", details: "" };
export type Entry = typeof blankEntry;
export const sections = ["Experience", "Projects", "Open Source", "Education"] as const;
export const profile = { name: "", role: "", email: "", phone: "", location: "", website: "", github: "", linkedin: "", summary: "", skills: "" };

export type Resume = typeof profile & Record<typeof sections[number], Entry[]> & {
  template: "Engineering" | "Modern" | "Classic" | "Compact";
  paper: "a4" | "letter";
};

export const blankResume: Resume = {
  ...profile, Experience: [blankEntry], Education: [blankEntry], Projects: [], "Open Source": [], template: "Engineering", paper: "a4",
};

export const exampleResume: Resume = {
  ...blankResume,
  name: "Mira Shah", role: "Product Designer", location: "Pune, India",
  email: "mira@example.com", website: "example.com/mira",
  summary: "Product designer with five years of experience simplifying payments and onboarding for small businesses.",
  Experience: [
    { ...blankEntry, title: "Product Designer", organization: "Paper Kite", location: "Pune", dates: "2023 – Present",
      details: "Redesigned checkout with three engineers, reducing abandoned payments by 18%.\nBuilt a shared library of 45 accessible components for web and mobile." },
    { ...blankEntry, title: "UX Designer", organization: "Fieldwork Studio", dates: "2021 – 2023",
      details: "Interviewed 28 shop owners and simplified account setup from nine steps to four." },
  ],
  Education: [{ ...blankEntry, title: "Bachelor of Design", organization: "Lakeview Institute", dates: "2017 – 2021", details: "" }],
  Projects: [{ ...blankEntry, title: "Transit Map", organization: "https://example.com/transit", dates: "2025", details: "Designed a high-contrast route planner and tested it with 16 commuters." }],
  skills: "Design: Figma, prototyping, user interviews, accessibility testing\nDevelopment: HTML, CSS",
};

export function readDraft(json: string): Resume {
  const data = JSON.parse(json);
  const strings = (value: unknown, fields: object) => value && typeof value === "object" &&
    Object.keys(fields).every(key => typeof (value as Record<string, unknown>)[key] === "string");
  if (!strings(data, profile) || !["Engineering", "Modern", "Classic", "Compact"].includes(data.template) ||
      !["a4", "letter"].includes(data.paper) || !sections.every(key =>
        Array.isArray(data[key]) && data[key].every((item: unknown) => strings(item, blankEntry)))) {
    throw new Error("Invalid resume draft");
  }
  return data;
}

const lines = (text: string) => text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);

export function webLink(text: string) {
  if (!text || /\s/.test(text)) return;
  try {
    const url = new URL(/^[a-z][\w+.-]*:/i.test(text) ? text : "https://" + text);
    if (["https:", "http:"].includes(url.protocol) && url.hostname.includes(".")) return url.href;
  } catch {
    return;
  }
}

export function profileUrl(network: "GitHub" | "LinkedIn", value: string) {
  const text = value.trim().replace(/^@/, "");
  if (!text) return;
  const prefix = network === "GitHub" ? "github.com/" : "linkedin.com/in/";
  return webLink(text.includes("/") ? text : prefix + text);
}

function run(text: string, bold = false, href?: string): Inline {
  return { kind: "text", text, style: { bold, italic: false, underline: !!href, strike: false, href } };
}

function joined(parts: Inline[]) {
  return parts.filter(item => item.kind === "text" && item.text.trim())
    .flatMap((item, index) => index ? [run("  |  "), item] : [item]);
}

export function hasContent(entry: Entry) {
  return Object.values(entry).some(value => typeof value === "string" && value.trim());
}

export function resumeBlocks(data: Resume): Para[] {
  const blocks: Para[] = [];
  const engineering = data.template === "Engineering";
  const centered = engineering || data.template === "Classic";
  const compact = data.template === "Compact";
  const accent = centered ? "191919" : compact ? "174639" : "174E83";
  const body = compact ? 10 : engineering ? 10.5 : 11;
  function line(content: string | Inline[], props: {
    size?: number; bold?: boolean; before?: number; color?: string; center?: boolean; heading?: boolean; bullet?: boolean;
  } = {}) {
    const inlines = typeof content === "string" ? (content.trim() ? [run(content.trim())] : []) : content;
    if (!inlines.length) return;
    blocks.push({
      kind: "para", align: props.center ? "center" : "left", heading: props.heading ? 2 : 0, indent: 0,
      base: { family: centered ? "caladea" : "sans", size: props.size ?? body, color: props.color ?? "202934", bold: props.bold },
      docxStyled: true, spacing: { before: props.before ?? 0, after: props.heading ? 5 : compact ? 1 : 3 },
      marker: props.bullet ? { label: "•", base: 13, level: 0 } : undefined,
      box: engineering && props.heading ? { bottomOnly: true, border: { width: 0.55, color: accent } } : undefined,
      inlines,
    });
  }
  function heading(title: string) {
    line(centered ? title : title.toUpperCase(), { size: body + 2, bold: true, before: compact ? 5 : 8, color: accent, heading: true });
  }
  line(data.name, { size: compact ? 20 : 25, bold: !engineering, color: accent, center: centered });
  line(data.role, { size: body + 1, bold: true, center: centered });
  const email = data.email.trim();
  const github = data.github.trim();
  const linkedin = data.linkedin.trim();
  line(joined([
    run(data.location), run(data.phone), run(email, false, /^[^\s@]+@[^\s@]+$/.test(email) ? "mailto:" + email : undefined),
    run(data.website, false, webLink(data.website.trim())),
    run(github ? "GitHub" : "", false, profileUrl("GitHub", github)),
    run(linkedin ? "LinkedIn" : "", false, profileUrl("LinkedIn", linkedin)),
  ]), { size: 10, center: centered });
  if (data.summary.trim()) {
    heading("Summary");
    lines(data.summary).forEach(text => line(text));
  }
  if (data.skills.trim()) {
    heading("Skills");
    for (const skill of lines(data.skills)) {
      const split = skill.indexOf(": ");
      line(split > 0 ? [run(skill.slice(0, split + 1), true), run(skill.slice(split + 1))] : skill);
    }
  }
  for (const key of sections) {
    const project = key === "Projects" || key === "Open Source";
    const entries = data[key].filter(hasContent);
    if (entries.length) heading(key);
    for (const [index, entry] of entries.entries()) {
      const href = project ? webLink(entry.organization.trim()) : undefined;
      const title = run(entry.title || (project ? entry.organization : ""), true, href);
      const organization = project && (href || !entry.title) ? "" : entry.organization;
      line(joined([title, run(organization), run(entry.location), run(entry.dates)]), { before: index ? 5 : 0 });
      lines(entry.summary).forEach(text => line(text));
      for (const text of lines(entry.details)) line(text.replace(/^[-•*]\s+/, ""), { bullet: true });
    }
  }
  return blocks;
}

export function buildResume(data: Resume, options: Pick<FlowOptions, "loadFont"> = {}) {
  return renderFlow(resumeBlocks(data), pageSpec(data.paper, false, data.template === "Compact" ? 34 : 44),
    { ...options, title: [data.name, "Resume"].filter(Boolean).join(" | ") });
}

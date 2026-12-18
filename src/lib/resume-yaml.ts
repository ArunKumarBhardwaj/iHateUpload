import { parse, stringify } from "yaml";
import { blankResume, hasContent, profileUrl, webLink, type Entry, type Resume } from "./resume";

type Fields = Record<string, unknown>;
function fields(value: unknown): Fields {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Expected a record");
  return value as Fields;
}
function list(value: unknown): unknown[] {
  if (value == null) return [];
  if (!Array.isArray(value)) throw new Error("Expected a list");
  return value;
}
function text(value: unknown): string {
  if (value == null) return "";
  if (typeof value !== "string") throw new Error("Expected text");
  return value.trim();
}

function entry(value: unknown): Entry {
  const item = fields(value);
  const name = text(item.name);
  const link = name.match(/^\[(.+?)\]\((https?:\/\/.+)\)$/);
  const degree = [text(item.degree), text(item.area)].filter(Boolean).join(" in ");
  return {
    title: text(item.position) || degree || link?.[1] || name,
    organization: text(item.company) || text(item.institution) || link?.[2] || text(item.url),
    location: text(item.location),
    dates: text(item.date) || [text(item.start_date), text(item.end_date)].filter(Boolean).join(" – "),
    summary: text(item.summary),
    details: list(item.highlights).map(text).join("\n"),
  };
}

/** Import the content of a RenderCV template. Rendering and automation settings stay out of the draft. */
export function importResumeYaml(source: string): Resume {
  const root = fields(parse(source, { schema: "failsafe", maxAliasCount: 0 }));
  const cv = fields(root.cv);
  const name = text(cv.name);
  if (!name) throw new Error("Missing CV name");
  const sections = fields(cv.sections ?? {});
  const data: Resume = {
    ...blankResume,
    name, role: text(cv.headline), email: text(cv.email), phone: text(cv.phone),
    location: text(cv.location), website: text(cv.website),
    summary: list(sections.profile_summary ?? sections.summary).map(text).join("\n"),
    skills: list(sections.skills).map(skill => {
      if (typeof skill === "string") return skill;
      const item = fields(skill);
      return [text(item.label), text(item.details)].filter(Boolean).join(": ");
    }).join("\n"),
    Experience: list(sections.experience).map(entry),
    Education: list(sections.education).map(entry),
    Projects: list(sections.projects).map(entry),
    "Open Source": list(sections.open_source).map(entry),
  };
  const theme = text(fields(root.design ?? {}).theme);
  if (theme === "classic") data.template = "Classic";
  if (theme === "moderncv") data.template = "Modern";
  if (theme === "sb2nov") data.template = "Compact";
  for (const network of [...list(cv.social_networks), ...list(cv.custom_connections)]) {
    const item = fields(network);
    const key = text(item.network ?? item.placeholder).toLowerCase();
    if (key === "github" || key === "linkedin") data[key] = text(item.url ?? item.username);
  }
  return data;
}

export function exportResumeYaml(data: Resume) {
  if (data.website.trim() && !webLink(data.website.trim())) {
    throw new Error("Check your portfolio URL before exporting YAML.");
  }
  const connections = (["GitHub", "LinkedIn"] as const).flatMap(network => {
    const value = network === "GitHub" ? data.github : data.linkedin;
    const url = profileUrl(network, value);
    if (value.trim() && !url) throw new Error(`Check your ${network} link before exporting YAML.`);
    return url ? [{ placeholder: network, fontawesome_icon: network.toLowerCase(), url }] : [];
  });
  const entries = (key: "Experience" | "Projects" | "Open Source" | "Education") =>
    data[key].filter(hasContent).map(item => {
      const url = webLink(item.organization.trim());
      const project = key === "Projects" || key === "Open Source";
      if (!item.title.trim() || (!project && !item.organization.trim())) {
        const required = project ? "a project name" : key === "Experience" ? "a job title and company" : "a degree and school";
        throw new Error(`Add ${required} to each entry in ${key} before exporting YAML.`);
      }
      if (project && item.organization.trim() && !url) throw new Error(`Check the project link in ${key} before exporting YAML.`);
      const name = url ? `[${item.title}](${url})` : item.title;
      const fields = key === "Experience" ? { company: item.organization, position: item.title }
        : key === "Education" ? { institution: item.organization, area: item.title } : { name };
      return {
        ...fields, date: item.dates, location: item.location, summary: item.summary,
        highlights: item.details.split("\n").filter(Boolean),
      };
    });
  const skills = data.skills.split("\n").filter(Boolean);
  const grouped = skills.every(skill => skill.includes(": "));
  const cv = {
    name: data.name, headline: data.role, location: data.location, phone: data.phone, email: data.email,
    website: webLink(data.website.trim()), custom_connections: connections,
    sections: {
      profile_summary: data.summary.split("\n").filter(Boolean),
      skills: grouped ? skills.map(skill => {
        const [label, ...rest] = skill.split(": ");
        return { label, details: rest.join(": ") };
      }) : skills,
      experience: entries("Experience"), projects: entries("Projects"),
      open_source: entries("Open Source"), education: entries("Education"),
    },
  };
  const theme = { Engineering: "engineeringresumes", Classic: "classic", Compact: "sb2nov", Modern: "moderncv" }[data.template];
  return stringify({ cv, design: { theme } }, (_, value) =>
    value === "" || (Array.isArray(value) && !value.length) ? undefined : value);
}

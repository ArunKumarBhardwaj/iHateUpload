import { expect, test } from "bun:test";
import { loadFont, pdfPages } from "./doc-render/testkit";
import { blankEntry, blankResume, buildResume, exampleResume, readDraft, resumeBlocks } from "./resume";

test("all templates produce selectable single-column text in reading order", async () => {
  for (const template of ["Engineering", "Modern", "Classic", "Compact"] as const) {
    const pdf = await buildResume({ ...exampleResume, template }, { loadFont });
    const pages = await pdfPages(pdf.bytes);
    expect(pages).toHaveLength(1);
    expect(pages[0]).toMatch(/Mira Shah.*mira@example.com.*Summary.*Skills.*CSS.*Experience.*Paper Kite.*Fieldwork Studio.*Projects.*Education/i);
    expect(pdf.warnings).toEqual([]);
  }
});

test("blank fields disappear, literal text is preserved and long resumes paginate", async () => {
  expect(resumeBlocks(blankResume)).toEqual([]);
  const details = Array.from({ length: 96 }, (_, i) => "Completed project " + i).join("\n");
  const pdf = await buildResume({ ...blankResume, name: "A & B <Team>", paper: "letter",
    Experience: [{ ...blankEntry, title: "Engineer", organization: "", dates: "", details }] }, { loadFont });
  const pages = await pdfPages(pdf.bytes);
  expect(pages.length).toBeGreaterThan(1);
  expect(pages[0]).toContain("A & B <Team>");
  expect(pages.at(-1)).toContain("Completed project 95");
  expect(pages.join(" ")).not.toMatch(/education|skills|projects/i);
});

test("a draft restores editable data and rejects missing or malformed fields", () => {
  expect(readDraft(JSON.stringify(exampleResume))).toEqual(exampleResume);
  for (const bad of [{}, { ...exampleResume, Experience: [null] }, { ...exampleResume, name: 3 }, { ...exampleResume, paper: "bad" }]) {
    expect(() => readDraft(JSON.stringify(bad))).toThrow();
  }
});

test("RenderCV YAML imports grouped skills, dated work and linked projects without executing settings", async () => {
  const { exportResumeYaml, importResumeYaml } = await import("./resume-yaml");
  const data = importResumeYaml('cv:\n  name: Test Person\n  phone: +1234\n  social_networks: [{network: GitHub, username: test}]\n  sections:\n    skills: [{label: Data, details: SQL}]\n    experience: [{company: Sample Co, position: Developer, start_date: 2020, end_date: present}]\n    open_source: [{name: "[Library](https://example.org/lib)", highlights: [Added tests]}]');
  expect(() => exportResumeYaml({ ...exampleResume, Experience: [{ ...blankEntry, title: "Analyst" }] })).toThrow(/company/);
  const parsed = importResumeYaml(exportResumeYaml(exampleResume));
  expect(parsed.skills).toBe(exampleResume.skills);
  expect(parsed.Experience).toEqual(exampleResume.Experience);
  expect(parsed.Projects).toEqual(exampleResume.Projects);
  expect(data.phone).toBe("+1234");
  expect(data.Experience[0].dates).toBe("2020 – present");
  expect(data.skills).toBe("Data: SQL");
  const [text] = await pdfPages((await buildResume(data, { loadFont })).bytes);
  expect(text).toMatch(/Test Person.*GitHub.*SQL.*Sample Co.*Open Source.*Library.*Added tests/);
  const links = resumeBlocks({ ...data, website: "javascript:alert(1)" }).flatMap(p => p.inlines)
    .flatMap(i => i.kind === "text" && i.style.href ? [i.style.href] : []);
  expect(links).toEqual(["https://github.com/test", "https://example.org/lib"]);
  expect(() => importResumeYaml("cv: {name: &n Test, headline: *n}")).toThrow();
  expect(() => importResumeYaml("other: 1")).toThrow();
});

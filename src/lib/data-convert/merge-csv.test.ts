import { describe, expect, test } from "bun:test";

import { parseCsv } from "@/lib/doc-render/tables";

import { mergeCsv } from "./merge-csv";

const rowsOf = (csv: string) => parseCsv(csv);

describe("mergeCsv", () => {
  test("files with the same columns are stacked under one header", () => {
    const out = mergeCsv([
      { name: "jan.csv", text: "name,amount\r\nAsha,10\r\nRavi,20\r\n" },
      { name: "feb.csv", text: "name,amount\nMeera,30\n" },
    ]);
    expect(rowsOf(out.csv)).toEqual([["name", "amount"], ["Asha", "10"], ["Ravi", "20"], ["Meera", "30"]]);
    expect(out.csv.startsWith("\uFEFF")).toBe(true);
    expect(out.rows).toBe(3);
    expect(out.note).toBe("3 rows from 2 files, 2 columns.");
  });

  test("columns are matched by name, whatever their order or case, and missing cells stay blank", () => {
    const out = mergeCsv([
      { name: "a.csv", text: "id,name\n1,Asha\n" },
      { name: "b.csv", text: "Name,city,ID\nRavi,Pune,2\n" },
    ]);
    expect(rowsOf(out.csv)).toEqual([["id", "name", "city"], ["1", "Asha", ""], ["2", "Ravi", "Pune"]]);
    expect(out.note).toContain("left blank");
  });

  test("quotes, commas, line breaks and other separators survive", () => {
    const out = mergeCsv([
      { name: "a.csv", text: 'id,note\n1,"one, two"\n2,"line one\nline two"\n' },
      { name: "b.csv", text: 'id;note\n3;"say ""hi"""\n' },
    ]);
    expect(rowsOf(out.csv)).toEqual([["id", "note"], ["1", "one, two"], ["2", "line one\nline two"], ["3", 'say "hi"']]);
  });

  test("a file column says where each row came from", () => {
    const out = mergeCsv(
      [
        { name: "jan.csv", text: "name\nAsha\n" },
        { name: "feb.csv", text: "name\nRavi\n" },
      ],
      { fileColumn: true },
    );
    expect(rowsOf(out.csv)).toEqual([["file", "name"], ["jan.csv", "Asha"], ["feb.csv", "Ravi"]]);
  });

  test("a file with no shared column is flagged, and an empty one is refused", () => {
    const out = mergeCsv([
      { name: "a.csv", text: "id,name\n1,Asha\n" },
      { name: "b.csv", text: "2,Ravi\n3,Meera\n" },
    ]);
    expect(out.note).toContain("b.csv shared no column names");
    expect(() => mergeCsv([{ name: "a.csv", text: "id\n1\n" }, { name: "empty.csv", text: "\n\n" }])).toThrow("empty.csv is empty");
  });
});

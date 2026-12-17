import { expect, test } from "bun:test";
import { evaluateRegex, maxDetails } from "./regex";

function run(pattern: string, text: string, flags = "g", replacement: string | null = null) {
  const result = evaluateRegex({ pattern, text, flags, replacement });
  if ("error" in result) throw new Error(result.error);
  return result;
}

test("lists ranges, named groups and optional captures", () => {
  expect(run("(?<word>a)(b)?", "A ab", "gi").matches).toEqual([
    { start: 0, end: 1, captures: [["$1", "A"], ["$2", undefined], ["$<word>", "A"]] },
    { start: 2, end: 4, captures: [["$1", "a"], ["$2", "b"], ["$<word>", "a"]] },
  ]);
});

test("respects first-only, sticky, multiline and dot-all flags", () => {
  expect(run("a", "aa", "", "").output).toBe("a");
  expect(run("a", "aa a", "gy").matches).toHaveLength(2);
  expect(run("^a.", "a\na\n", "gms").matches).toHaveLength(2);
});

test("zero-width Unicode matches advance over a whole code point and include the end", () => {
  const result = run("(?:)", "😀a", "gu", "-");
  expect(result.matches.map(m => m.start)).toEqual([0, 2, 3]);
  expect(result.output).toBe("-😀-a-");
});

test("replacement follows the browser's substitution rules", () => {
  const text = "aa b!";
  for (const pattern of ["(?<first>a)?(a|b)", "(a)?(a|b)", "(?=a)"]) {
    for (const replacement of ["", "$01/$2/$12/$0/$$/$&/$99", "$` $' $<first> $<unknown>", "$<$1>"]) {
      expect(run(pattern, text, "g", replacement).output).toBe(text.replace(new RegExp(pattern, "g"), replacement));
    }
  }
});

test("limits match details without changing the full preview", () => {
  const text = "a".repeat(maxDetails + 1);
  const result = run("(a)", text, "g", "$1!");
  expect(result.matches.at(-1)?.captures).toEqual([]);
  expect(result.output).toBe("a!".repeat(text.length));
});

test("reports invalid patterns and bounds text, captures, matches and replacement expansion", () => {
  expect(() => run("[", "")).toThrow();
  expect(() => run("x", "x".repeat(200001))).toThrow("200,000");
  expect(() => run("(?=(.*))", "a".repeat(4000))).toThrow("capture data");
  expect(() => run(".", "a".repeat(5001))).toThrow("5,000");
  expect(() => run(".", "a".repeat(4000), "g", "$'")).toThrow("500,000");
});

import { describe, expect, test } from "bun:test";

import { fitToVideo, linesAt, placeLines, plainLines, subtitleText, wrap } from "./burn";
import { readCues } from "./subtitles";

// Every character 10 px wide: easy to reason about.
const tenEach = (s: string) => Array.from(s).length * 10;
const style = { size: "medium", place: "bottom", look: "outline" } as const;

describe("subtitleText", () => {
  test("reads UTF-8, UTF-16 with a byte-order mark, and Windows-1252", () => {
    expect(subtitleText(new TextEncoder().encode("Café ✓"))).toBe("Café ✓");
    const le = new Uint8Array([0xff, 0xfe, ...[..."Hé"].flatMap((c) => [c.charCodeAt(0), 0])]);
    expect(subtitleText(le)).toBe("Hé");
    const be = new Uint8Array([0xfe, 0xff, ...[..."Hé"].flatMap((c) => [0, c.charCodeAt(0)])]);
    expect(subtitleText(be)).toBe("Hé");
    // "Café – ok" saved by an old Windows editor: é is 0xE9, the dash 0x96.
    expect(subtitleText(new Uint8Array([0x43, 0x61, 0x66, 0xe9, 0x20, 0x96, 0x20, 0x6f, 0x6b]))).toBe("Café – ok");
  });
});

describe("plainLines", () => {
  test("shows words, not markup", () => {
    expect(plainLines("<i>Hello</i> <b>there</b>\n<font color=\"#ff0\">Bob</font> &amp; Al")).toEqual(["Hello there", "Bob & Al"]);
    expect(plainLines("{\\an8}Top text")).toEqual(["Top text"]);
    expect(plainLines("<v Mary>Hi\n<c.loud>Bye</c>")).toEqual(["Mary: Hi", "Bye"]);
    expect(plainLines("  \n\n")).toEqual([]);
  });
});

describe("linesAt", () => {
  const cues = readCues(`1
00:00:01,000 --> 00:00:03,000
First

2
00:00:02,500 --> 00:00:04,000
Second
line
`);
  test("shows a cue from its start up to, not including, its end", () => {
    expect(linesAt(cues, 999)).toEqual([]);
    expect(linesAt(cues, 1000)).toEqual(["First"]);
    expect(linesAt(cues, 3000)).toEqual(["Second", "line"]);
    expect(linesAt(cues, 4000)).toEqual([]);
  });
  test("overlapping cues both show, the earlier one first", () => {
    expect(linesAt(cues, 2600)).toEqual(["First", "Second", "line"]);
  });
});

describe("wrap", () => {
  test("breaks at spaces to fit", () => {
    expect(wrap("one two three four", 90, tenEach)).toEqual(["one two", "three", "four"]);
    expect(wrap("fits", 90, tenEach)).toEqual(["fits"]);
  });
  test("breaks between letters when a word or a script without spaces is too wide", () => {
    expect(wrap("abcdefghijkl", 50, tenEach)).toEqual(["abcde", "fghij", "kl"]);
    expect(wrap("今日はいい天気ですね", 40, tenEach)).toEqual(["今日はい", "い天気で", "すね"]);
  });
  test("no line is ever wider than allowed, unless one letter is", () => {
    for (const line of wrap("a bb ccc dddd eeeee ffffff ggggggg", 55, tenEach)) expect(tenEach(line)).toBeLessThanOrEqual(55);
  });
});

describe("placeLines", () => {
  test("bottom lines end above the bottom margin, top lines start below the top one", () => {
    const low = placeLines(["Hello"], 1920, 1080, style, tenEach);
    expect(low.font).toBe(59);
    expect(low.top + low.block).toBe(1080 - low.margin);
    const high = placeLines(["Hello"], 1920, 1080, { ...style, place: "top" }, tenEach);
    expect(high.top).toBe(high.margin);
    expect(high.rows[0].x).toBe(960);
  });
  test("a tall phone video gets the same text size as a wide one", () => {
    expect(placeLines(["Hi"], 1080, 1920, style, tenEach).font).toBe(placeLines(["Hi"], 1920, 1080, style, tenEach).font);
  });
  test("long lines are wrapped inside 90% of the width", () => {
    const placed = placeLines(["word ".repeat(60).trim()], 640, 360, style, tenEach);
    expect(placed.rows.length).toBeGreaterThan(1);
    for (const r of placed.rows) expect(tenEach(r.text)).toBeLessThanOrEqual(576);
  });
});

describe("fitToVideo", () => {
  test("keeps cues that start before the video ends and counts the rest", () => {
    const cues = readCues(`00:00:01.000 --> 00:00:02.000
In
00:00:05.500 --> 00:00:07.000
Runs past the end
00:00:06.000 --> 00:00:07.000
After
00:00:03.000 --> 00:00:04.000
<i></i>
`);
    const { shown, late } = fitToVideo(cues, 6);
    expect(shown.map((c) => c.text)).toEqual(["In", "Runs past the end"]);
    expect(late).toBe(1);
  });
});

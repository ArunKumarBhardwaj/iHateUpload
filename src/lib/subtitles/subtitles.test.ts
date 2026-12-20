import { expect, test } from "bun:test";

import { readCues, writeSrt, writeVtt } from "./subtitles";

const srt = "\uFEFF1\r\n00:00:01,000 --> 00:00:04,250\r\nHello, Zoë!\r\n<i>Second line</i>\r\n\r\n2\r\n00:01:02,5 --> 01:00:03,999\r\nNext\r\n";

test("SRT becomes VTT with the same times and text", () => {
  expect(writeVtt(readCues(srt))).toBe(
    "WEBVTT\n\n00:00:01.000 --> 00:00:04.250\nHello, Zoë!\n<i>Second line</i>\n\n00:01:02.500 --> 01:00:03.999\nNext\n",
  );
});

test("VTT becomes SRT: headers, notes and styles go, short times and cue settings are read", () => {
  const vtt = [
    "WEBVTT - made by hand",
    "",
    "STYLE",
    "::cue { color: yellow }",
    "",
    "NOTE This is a comment",
    "",
    "intro",
    "01:02.000 --> 01:05.500 align:start position:10%",
    "<v Asha>Where are you?</v>",
    "",
    "00:01:06.000 --> 00:01:07.000",
    "<c.loud>Here</c> &amp; there <00:01:06.500>now",
  ].join("\n");
  expect(writeSrt(readCues(vtt))).toBe(
    "1\r\n00:01:02,000 --> 00:01:05,500\r\nAsha: Where are you?\r\n\r\n2\r\n00:01:06,000 --> 00:01:07,000\r\nHere & there now\r\n",
  );
});

test("a missing blank line between cues does not merge them", () => {
  const cues = readCues("1\n00:00:01,000 --> 00:00:02,000\nOne\n2\n00:00:03,000 --> 00:00:04,000\nTwo\n");
  expect(cues.map((c) => c.text)).toEqual(["One", "Two"]);
});

test("text that would break a VTT cue is escaped", () => {
  const out = writeVtt([{ start: 0, end: 1000, text: "a --> b < c & d" }]);
  expect(out).toContain("a --&gt; b &lt; c &amp; d");
});

test("a file without times is refused", () => {
  expect(() => readCues("just words")).toThrow("has no subtitles");
});

test("round trip SRT → VTT → SRT keeps everything", () => {
  const cues = readCues(srt);
  expect(readCues(writeVtt(cues))).toEqual(cues);
  expect(readCues(writeSrt(cues))).toEqual(cues);
});

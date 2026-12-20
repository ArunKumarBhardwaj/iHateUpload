import { convert } from "@/lib/data-convert/process";
import type { FileItem } from "@/lib/job";

import { readCues, writeSrt, writeVtt, type Cue } from "./subtitles";

const lasts = (cues: Cue[]) => {
  const end = Math.max(...cues.map((c) => c.end)) / 1000;
  const m = Math.floor(end / 60);
  return `${cues.length.toLocaleString("en-US")} subtitle${cues.length === 1 ? "" : "s"}, up to ${m}:${String(Math.floor(end % 60)).padStart(2, "0")}.`;
};

export function processSrtToVtt(files: FileItem[], onProgress: (ratio: number) => void) {
  return convert(files, onProgress, "vtt", "text/vtt", (text) => {
    const cues = readCues(text);
    return { text: writeVtt(cues), note: lasts(cues) };
  });
}

export function processVttToSrt(files: FileItem[], onProgress: (ratio: number) => void) {
  return convert(files, onProgress, "srt", "application/x-subrip", (text) => {
    const cues = readCues(text);
    return { text: writeSrt(cues), note: `${lasts(cues)} Styling only VTT knows was left out.` };
  });
}

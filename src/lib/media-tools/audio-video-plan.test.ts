import { describe, expect, test } from "bun:test";

import { sortInputs, stageSize } from "./audio-video-plan";

const f = (name: string, type = "") => ({ name, type });

describe("sortInputs", () => {
  test("finds the sound and the picture in any order", () => {
    expect(sortInputs([f("cover.jpg", "image/jpeg"), f("song.mp3", "audio/mpeg")])).toEqual({ sound: 1, picture: 0 });
    expect(sortInputs([f("voice.m4a"), f("photo.HEIC")])).toEqual({ sound: 0, picture: 1 });
    expect(sortInputs([f("song.mp3", "audio/mpeg")])).toEqual({ sound: 0, picture: null });
  });

  test("says what is missing or too much", () => {
    expect(() => sortInputs([f("cover.png", "image/png")])).toThrow("Add a song");
    expect(() => sortInputs([f("a.mp3"), f("b.mp3")])).toThrow("one sound at a time");
    expect(() => sortInputs([f("a.mp3"), f("b.png"), f("c.jpg")])).toThrow("Add one picture");
  });
});

describe("stageSize", () => {
  test("keeps the picture's shape with the long side at 1280, both sides even", () => {
    expect(stageSize("picture", { width: 3000, height: 3000 })).toEqual({ width: 1280, height: 1280 });
    expect(stageSize("picture", { width: 600, height: 401 })).toEqual({ width: 1280, height: 856 });
    expect(stageSize("picture", { width: 1080, height: 1920 })).toEqual({ width: 720, height: 1280 });
  });

  test("fixed shapes ignore the picture, and no picture means wide", () => {
    expect(stageSize("wide", { width: 100, height: 900 })).toEqual({ width: 1280, height: 720 });
    expect(stageSize("square", null)).toEqual({ width: 1080, height: 1080 });
    expect(stageSize("tall", null)).toEqual({ width: 720, height: 1280 });
    expect(stageSize("picture", null)).toEqual({ width: 1280, height: 720 });
  });
});

import { expect, test } from "bun:test";
import { addStop, gradientCss, gradientSvg, type Gradient } from "./gradient";

const gradient: Gradient = {
  type: "linear", angle: 135, x: 25, y: 0,
  stops: [
    { id: 2, position: 0, color: "#000000" },
    { id: 4, position: 100, color: "#FFFFFF" },
  ],
};

test("adding stops preserves existing colors and splits the largest gap", () => {
  const stops = addStop(gradient.stops, 20);
  expect(stops[1]).toEqual({ id: 5, color: "#333333", position: 20 });
  expect(addStop(stops)[2]).toEqual({ id: 6, color: "#999999", position: 60 });
  expect(gradient.stops).toHaveLength(2);
});

test("colors extend to the edges and equal offsets retain a hard transition", () => {
  const stops = gradient.stops.map(s => ({ ...s, position: 50 }));
  expect(addStop(stops, 20)[0].color).toBe("#000000");
  expect(addStop(stops, 80)[2].color).toBe("#FFFFFF");
  expect(gradientCss({ ...gradient, stops })).toBe("linear-gradient(135deg, #000000 50%, #FFFFFF 50%)");
});

test("a diagonal CSS gradient projects the corners of a non-square SVG", () => {
  const svg = gradientSvg(gradient, 300, 100);
  expect(svg).toContain('viewBox="0 0 300 100"');
  const coordinates = Array.from(svg.matchAll(/[xy][12]="([^"]+)"/g), match => Number(match[1]));
  expect(coordinates.map(Math.round)).toEqual([50, -50, 250, 150]);
  expect(svg).toContain('<stop offset="100%" stop-color="#FFFFFF"/>');
});

test("radial export reaches the farthest corner from an offset center", () => {
  const radial = { ...gradient, type: "radial" as const };
  expect(gradientCss(radial)).toBe("radial-gradient(circle at 25% 0%, #000000 0%, #FFFFFF 100%)");
  expect(gradientSvg(radial, 400, 400)).toContain('cx="100" cy="0" r="500"');
});

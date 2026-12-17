import { expect, test } from "bun:test";
import { linkContent, generatePassword, passwordGroups, wifiCode, qrContrast } from "./generators";

test("passwords contain every enabled group, even at minimum length", () => {
  for (const length of [8, 20, 128]) {
    for (let mask = 1; mask < 16; mask++) {
      const groups = Object.values(passwordGroups).filter((_, i) => mask & (1 << i));
      const value = generatePassword(length, groups, true);
      expect(value).toHaveLength(length);
      expect(value).not.toMatch(/[0O1Il]/);
      expect([...value].every(c => groups.some(group => group.includes(c)))).toBe(true);
      for (const group of groups) expect([...value].some(c => group.includes(c))).toBe(true);
    }
  }
  expect(() => generatePassword(8, [], false)).toThrow();
  expect(() => generatePassword(0, [passwordGroups.Numbers], false)).toThrow();
});

test("Wi-Fi QR fields escape delimiters and omit passwords for open networks", () => {
  expect(wifiCode("Cafe;east", "a,b:c", false)).toBe("WIFI:T:WPA;S:Cafe\\;east;P:a\\,b\\:c;;");
  expect(wifiCode("Open", "secret", true)).toBe("WIFI:T:nopass;S:Open;;");
});

test("QR ink must be darker and distinguishable from its background", () => {
  expect(qrContrast("#000000", "#ffffff")).toBeCloseTo(21);
  expect(qrContrast("#ffffff", "#000000")).toBeLessThan(1);
  expect(qrContrast("#bbbbbb", "#cccccc")).toBeLessThan(2);
});

test("QR links preserve nested URLs, accept bare domains and reject other protocols", () => {
  expect(linkContent("example.org")).toBe("https://example.org/");
  expect(linkContent("https://example.org/?to=https://example.com")).toBe("https://example.org/?to=https://example.com");
  expect(linkContent("ftp://example.com")).toBe("");
  expect(linkContent("https://user:pass@example.com")).toBe("");
});

import { expect, test } from "bun:test";
import QRCode from "qrcode";

import { meaningOf, qrReport, readQr, type Pixels } from "./read";

/** A QR code drawn in code: `scale` pixels per module, a 4-module quiet zone, optional light-on-dark. */
function qrPixels(text: string, { scale = 4, inverted = false, offset = 0 } = {}): Pixels {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: "M" });
  const quiet = 4;
  const side = (modules.size + quiet * 2) * scale + offset * 2;
  const data = new Uint8ClampedArray(side * side * 4);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const mx = Math.floor((x - offset) / scale) - quiet;
      const my = Math.floor((y - offset) / scale) - quiet;
      const dark = mx >= 0 && my >= 0 && mx < modules.size && my < modules.size && modules.get(my, mx) === 1;
      const v = dark !== inverted ? 20 : 235;
      data.set([v, v, v, 255], (y * side + x) * 4);
    }
  }
  return { data, width: side, height: side };
}

test("reads the text back from a QR code", () => {
  expect(readQr(qrPixels("https://example.com/menu?table=4"))).toBe("https://example.com/menu?table=4");
});

test("reads codes printed light on dark, and away from the corner", () => {
  expect(readQr(qrPixels("Hello, Zoë", { inverted: true }))).toBe("Hello, Zoë");
  expect(readQr(qrPixels("off centre", { offset: 60 }))).toBe("off centre");
});

test("a picture with no code gives null", () => {
  const blank = { data: new Uint8ClampedArray(200 * 200 * 4).fill(200), width: 200, height: 200 };
  expect(readQr(blank)).toBeNull();
});

test("Wi-Fi, UPI, mail, phone and links are named", () => {
  expect(meaningOf('WIFI:T:WPA;S:Cafe\\;Guest;P:pa\\"ss;H:true;;')).toEqual({
    kind: "wifi",
    network: "Cafe;Guest",
    password: 'pa"ss',
    security: "WPA",
    hidden: true,
  });
  expect(meaningOf("upi://pay?pa=shop@okbank&pn=Chai%20Point&am=40")).toEqual({
    kind: "upi",
    payee: "shop@okbank",
    name: "Chai Point",
    amount: "40",
  });
  expect(meaningOf("mailto:a@b.co?subject=hi")).toEqual({ kind: "email", to: "a@b.co" });
  expect(meaningOf("tel:+911234567890")).toEqual({ kind: "phone", number: "+911234567890" });
  expect(meaningOf("just words").kind).toBe("text");
});

test("the report names each picture and warns before links and payments", () => {
  const report = qrReport([
    { name: "menu.jpg", text: "https://example.com/m" },
    { name: "blur.jpg", text: null },
  ]);
  expect(report).toContain("menu.jpg\nA link to example.com. Check the address");
  expect(report).toContain("\n\nhttps://example.com/m\n");
  expect(report).toContain("blur.jpg\nNo QR code found.");
});

test("a code drawn by the encoder survives the full round trip through the report", () => {
  const wifi = "WIFI:T:WPA;S:Home;P:secret123;;";
  const report = qrReport([{ name: "router.png", text: readQr(qrPixels(wifi)) }]);
  expect(report).toContain("Wi-Fi network: Home\nPassword: secret123\nSecurity: WPA");
});

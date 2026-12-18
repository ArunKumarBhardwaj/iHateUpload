import jsQR from "jsqr";

export type Pixels = { data: Uint8ClampedArray; width: number; height: number };

/** The text in the QR code, or null. Light-on-dark codes are read too. */
export function readQr(px: Pixels): string | null {
  const found = jsQR(px.data, px.width, px.height, { inversionAttempts: "attemptBoth" });
  return found ? found.data : null;
}

export type QrMeaning =
  | { kind: "link"; url: string }
  | { kind: "wifi"; network: string; password: string; security: string; hidden: boolean }
  | { kind: "email"; to: string }
  | { kind: "phone"; number: string }
  | { kind: "upi"; payee: string; name: string; amount: string }
  | { kind: "text" };

/** Wi-Fi codes escape \ ; , : and " with a backslash. */
function wifiField(body: string, key: string): string {
  const match = new RegExp(`(?:^|;)${key}:((?:\\\\.|[^;])*)`).exec(body);
  return match ? match[1].replace(/\\(.)/g, "$1") : "";
}

/** What kind of thing the code holds, so the report can say it in words. */
export function meaningOf(text: string): QrMeaning {
  const t = text.trim();
  if (/^https?:\/\//i.test(t)) return { kind: "link", url: t };
  if (/^WIFI:/i.test(t)) {
    const body = t.slice(5);
    return {
      kind: "wifi",
      network: wifiField(body, "S"),
      password: wifiField(body, "P"),
      security: wifiField(body, "T") || "none",
      hidden: /^true$/i.test(wifiField(body, "H")),
    };
  }
  if (/^mailto:/i.test(t)) return { kind: "email", to: t.slice(7).split("?")[0] };
  if (/^tel:/i.test(t)) return { kind: "phone", number: t.slice(4) };
  if (/^upi:\/\/pay\?/i.test(t)) {
    const q = new URLSearchParams(t.slice(t.indexOf("?") + 1));
    return { kind: "upi", payee: q.get("pa") ?? "", name: q.get("pn") ?? "", amount: q.get("am") ?? "" };
  }
  return { kind: "text" };
}

export function describe(meaning: QrMeaning): string[] {
  switch (meaning.kind) {
    case "link": {
      let host = "";
      try {
        host = new URL(meaning.url).hostname;
      } catch {
        // Not a parseable address; the raw text below still shows it.
      }
      return [`A link${host ? ` to ${host}` : ""}. Check the address before you open it: a sticker over a real code can send you somewhere else.`];
    }
    case "wifi":
      return [
        `Wi-Fi network: ${meaning.network || "(no name)"}${meaning.hidden ? " (hidden)" : ""}`,
        `Password: ${meaning.password || "(none)"}`,
        `Security: ${meaning.security}`,
      ];
    case "email":
      return [`An email address: ${meaning.to}`];
    case "phone":
      return [`A phone number: ${meaning.number}`];
    case "upi":
      return [
        `A UPI payment request to ${meaning.name ? `${meaning.name} (${meaning.payee})` : meaning.payee}${meaning.amount ? ` for ₹${meaning.amount}` : ""}.`,
        "Check the name in your payment app before you pay.",
      ];
    case "text":
      return [];
  }
}

export function qrReport(found: { name: string; text: string | null }[]): string {
  const blocks = found.map(({ name, text }) => {
    if (text === null) {
      return `${name}\nNo QR code found. Try a sharper, straighter photo where the code fills more of the picture.`;
    }
    return [name, ...describe(meaningOf(text)), "", text].join("\n");
  });
  return `${blocks.join("\n\n---\n\n")}\n`;
}

export const passwordGroups = {
  Uppercase: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  Lowercase: "abcdefghijklmnopqrstuvwxyz",
  Numbers: "0123456789",
  Symbols: "!@#$%^&*()-_=+[]{}:,.?",
};

export function generatePassword(length: number, selected: string[], avoidSimilar: boolean) {
  const groups = Object.values(passwordGroups).filter(group => selected.includes(group)).map(group => avoidSimilar ? group.replace(/[0O1Il]/g, "") : group);
  const alphabet = groups.join("");
  if (!Number.isInteger(length) || length < 8 || length > 128 || !alphabet) {
    throw new Error("Choose a length from 8 to 128 and at least one character set.");
  }

  // Reject the incomplete range so every character is equally likely.
  const limit = 256 - (256 % alphabet.length);
  const bytes = new Uint8Array(length * 2);
  for (;;) {
    let value = "";
    while (value.length < length) {
      crypto.getRandomValues(bytes);
      for (const byte of bytes) {
        if (byte < limit) value += alphabet[byte % alphabet.length];
        if (value.length === length) break;
      }
    }
    if (groups.every(group => [...value].some(c => group.includes(c)))) return value;
  }
}

export function wifiCode(network: string, password: string, open: boolean) {
  const escape = (s: string) => s.replace(/[\\;,":]/g, "\\$&");
  const fields = open ? "T:nopass" : "T:WPA";
  return `WIFI:${fields};S:${escape(network)};${open ? "" : "P:" + escape(password) + ";"};`;
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map(i => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
}

export function qrContrast(ink: string, background: string) {
  return (luminance(background) + 0.05) / (luminance(ink) + 0.05);
}

export function linkContent(value: string) {
  const trimmed = value.trim();
  const hasProtocol = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed);
  try {
    const url = new URL(hasProtocol ? trimmed : "https://" + trimmed);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return "";
    return url.href;
  } catch {
    return "";
  }
}

/**
 * Password locking for any file, with the browser's own WebCrypto.
 *
 * Layout: "IHU1" | iterations (uint32) | salt (16) | iv (12) | AES-256-GCM data.
 * The first 36 bytes are authenticated too, so a changed header fails to open.
 * Inside the locked part: name length (uint16) | name (UTF-8) | the file.
 */

const MAGIC = [0x49, 0x48, 0x55, 0x31];
const HEADER = 36;
export const PBKDF2_ROUNDS = 600_000;
/** A crafted file must not be able to ask for hours of key stretching. */
const MAX_ROUNDS = 10_000_000;

export class LockedFileError extends Error {}

async function keyFrom(password: string, salt: Uint8Array, iterations: number, use: "encrypt" | "decrypt") {
  const base = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password.normalize("NFC")),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    [use],
  );
}

export async function lockFile(name: string, data: Uint8Array, password: string): Promise<Uint8Array> {
  const header = new Uint8Array(HEADER);
  header.set(MAGIC);
  new DataView(header.buffer).setUint32(4, PBKDF2_ROUNDS);
  crypto.getRandomValues(header.subarray(8));
  const label = new TextEncoder().encode(name).subarray(0, 0xffff);
  const inner = new Uint8Array(2 + label.length + data.length);
  new DataView(inner.buffer).setUint16(0, label.length);
  inner.set(label, 2);
  inner.set(data, 2 + label.length);
  const key = await keyFrom(password, header.subarray(8, 24), PBKDF2_ROUNDS, "encrypt");
  const sealed = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: header.subarray(24, 36), additionalData: header },
      key,
      inner,
    ),
  );
  const out = new Uint8Array(HEADER + sealed.length);
  out.set(header);
  out.set(sealed, HEADER);
  return out;
}

export async function unlockFile(
  data: Uint8Array,
  password: string,
): Promise<{ name: string; data: Uint8Array }> {
  if (data.length < HEADER + 16 || MAGIC.some((byte, i) => data[i] !== byte)) {
    throw new LockedFileError("was not locked with this tool");
  }
  const header = data.slice(0, HEADER);
  const rounds = new DataView(header.buffer).getUint32(4);
  if (rounds < 1 || rounds > MAX_ROUNDS) throw new LockedFileError("is damaged");
  const key = await keyFrom(password, header.subarray(8, 24), rounds, "decrypt");
  let inner: Uint8Array;
  try {
    inner = new Uint8Array(
      await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: header.subarray(24, 36), additionalData: header },
        key,
        data.subarray(HEADER) as BufferSource,
      ),
    );
  } catch {
    throw new LockedFileError("did not open: the password is wrong, or the file was changed");
  }
  const length = new DataView(inner.buffer).getUint16(0);
  return {
    name: new TextDecoder().decode(inner.subarray(2, 2 + length)),
    data: inner.subarray(2 + length),
  };
}

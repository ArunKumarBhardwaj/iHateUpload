import { expect, test } from "bun:test";

import { checksumReport, digestsOf, matchDigest, normalizeDigest } from "./checksum";

// Published test vectors for "abc" (RFC 1321, FIPS 180-4) and CRC-32/ISO-HDLC.
const ABC = {
  "SHA-256": "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  "SHA-1": "a9993e364706816aba3e25717850c26c9cd0d89d",
  "SHA-512":
    "ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f",
  MD5: "900150983cd24fb0d6963f7d28e17f72",
  CRC32: "352441c2",
};

test("digests match the published vectors", async () => {
  expect(await digestsOf(new Blob(["abc"]))).toEqual(ABC);
});

test("a file bigger than one read slice hashes the same as in one go", async () => {
  const bytes = new Uint8Array(20 * 1024 * 1024 + 7).map((_, i) => (i * 31) % 251);
  const seen: number[] = [];
  const sliced = await digestsOf(new Blob([bytes]), (r) => seen.push(r));
  const whole = Buffer.from(await crypto.subtle.digest("SHA-256", bytes)).toString("hex");
  expect(sliced["SHA-256"]).toBe(whole);
  expect(seen.length).toBe(3);
  expect(seen.at(-1)).toBe(1);
});

test("an empty file has the well-known empty digests", async () => {
  const d = await digestsOf(new Blob([]));
  expect(d["SHA-256"]).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  expect(d.MD5).toBe("d41d8cd98f00b204e9800998ecf8427e");
});

test("pasted checksums are matched however they were printed", () => {
  expect(normalizeDigest("  SHA256:BA7816BF 8F01CFEA\n")).toBe("ba7816bf8f01cfea");
  expect(matchDigest(ABC, ABC["SHA-256"].toUpperCase())).toBe("SHA-256");
  expect(matchDigest(ABC, `md5:${ABC.MD5}`)).toBe("MD5");
  expect(matchDigest(ABC, "deadbeef")).toBeNull();
  expect(matchDigest(ABC, "   ")).toBeNull();
});

test("the report says MATCH or NO MATCH first, then every checksum", () => {
  const files = [{ name: "abc.txt", size: 3, digests: ABC }];
  const yes = checksumReport(files, ABC["SHA-1"]);
  expect(yes.split("\n")[0]).toBe("MATCH: the checksum you pasted is the SHA-1 of abc.txt.");
  expect(yes).toContain(`SHA-256  ${ABC["SHA-256"]}`);
  expect(checksumReport(files, "1234").split("\n")[0]).toStartWith("NO MATCH:");
  expect(checksumReport(files, "").split("\n")[0]).toBe("abc.txt (3 bytes)");
});

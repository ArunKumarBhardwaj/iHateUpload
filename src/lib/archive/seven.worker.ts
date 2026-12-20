/**
 * Runs 7-Zip away from the page. It is loaded from our own origin by URL, not bundled, so the
 * LGPL library stays a separate file that can be swapped, and its Node-only branches are never
 * resolved. The page ends this worker after one archive, which frees everything it held.
 */
import { SEVEN_ZIP_DIR } from "@/lib/wasm-assets";

import { ArchiveError } from "./open";
import { extractWithSevenZip, type SevenZipModule } from "./seven";

export type SevenRequest = { file: File; password: string | null; limit: number };
export type SevenReply =
  | { ok: true; files: { path: string; data: Uint8Array }[] }
  | { ok: false; reason: ArchiveError["reason"] | null; message: string };

type Factory = (options: Record<string, unknown>) => Promise<SevenZipModule & { FS: { mount(fs: unknown, opts: unknown, at: string): void }; WORKERFS: unknown }>;

self.onmessage = async ({ data }: MessageEvent<SevenRequest>) => {
  const reply = (message: SevenReply, transfer: Transferable[] = []) => self.postMessage(message, { transfer });
  try {
    const url = `${SEVEN_ZIP_DIR}/7zz.es6.js`;
    const { default: SevenZip } = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url)) as { default: Factory };
    const log: string[] = [];
    const z = await SevenZip({
      locateFile: (name: string) => `${SEVEN_ZIP_DIR}/${name}`,
      print: (line: string) => log.push(line),
      printErr: (line: string) => log.push(line),
    });
    // WORKERFS reads the File where it is, so the archive is not copied into WASM memory.
    z.FS.mkdir("/in");
    z.FS.mount(z.WORKERFS, { files: [data.file] }, "/in");
    const found = extractWithSevenZip(z, log, `/in/${data.file.name}`, "/out", data.password, data.limit);
    const files = await Promise.all(found.map(async (f) => ({ path: f.path, data: await f.bytes() })));
    reply({ ok: true, files }, files.map((f) => f.data.buffer as ArrayBuffer));
  } catch (error) {
    reply(
      error instanceof ArchiveError
        ? { ok: false, reason: error.reason, message: error.message }
        : { ok: false, reason: null, message: error instanceof Error ? error.message : String(error) },
    );
  }
};

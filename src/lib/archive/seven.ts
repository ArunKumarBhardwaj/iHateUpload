import { ArchiveError, type Unpacked } from "./open";

/** The part of a 7z-wasm module this needs: its file system and its command line. */
export type SevenZipModule = {
  FS: {
    mkdir(path: string): void;
    readdir(path: string): string[];
    lstat(path: string): { mode: number; size: number };
    isDir(mode: number): boolean;
    isFile(mode: number): boolean;
    readFile(path: string): Uint8Array;
  };
  callMain(args: string[]): number | void;
};

/**
 * 7-Zip asks on the console when it needs a password and none was given, which would hang the tab.
 * So it always gets one; with this one, a locked archive simply fails like a wrong password.
 */
const NO_PASSWORD = "ihateupload-no-password";

const LOCKED = /wrong password/i;

function failure(log: string[], password: string | null): ArchiveError {
  if (log.some((line) => LOCKED.test(line))) {
    return password === null
      ? new ArchiveError("password", "is locked with a password. Type it in Password and try again")
      : new ArchiveError("wrong-password", "did not open with that password. Check it and try again");
  }
  return new ArchiveError("unreadable", "is not an archive this tool can open, or it is damaged");
}

/** Every regular file under `dir`; links and devices are left behind. */
function walk(z: SevenZipModule, dir: string, prefix: string, out: Unpacked[]) {
  for (const name of z.FS.readdir(dir)) {
    if (name === "." || name === "..") continue;
    const full = `${dir}/${name}`;
    const path = prefix ? `${prefix}/${name}` : name;
    const { mode, size } = z.FS.lstat(full);
    if (z.FS.isDir(mode)) walk(z, full, path, out);
    else if (z.FS.isFile(mode)) out.push({ path, size, bytes: async () => z.FS.readFile(full) });
  }
}

/**
 * Lists `archive` first, so a wrong password or an oversized archive stops before anything is
 * unpacked, then extracts it into `outDir`. `log` collects what 7-Zip printed for this module.
 */
export function extractWithSevenZip(
  z: SevenZipModule,
  log: string[],
  archive: string,
  outDir: string,
  password: string | null,
  limit: number,
): Unpacked[] {
  const pass = `-p${password ?? NO_PASSWORD}`;
  log.length = 0;
  if (z.callMain(["l", "-slt", archive, pass, "-y"])) throw failure(log, password);
  let total = 0;
  let folder = false;
  for (const line of log) {
    if (line.startsWith("Folder = ")) folder = line.endsWith("+");
    // "Size = " comes after "Folder = " in each file's block; the archive's own block has neither.
    else if (line.startsWith("Size = ") && !folder) total += Number(line.slice(7)) || 0;
  }
  if (total > limit) throw new ArchiveError("too-big", "unpacks to more than this tab can hold");
  log.length = 0;
  z.FS.mkdir(outDir);
  // Exit code 1 is a warning (such as bytes after the end); the files are fine.
  if ((z.callMain(["x", archive, `-o${outDir}`, pass, "-y", "-bso0", "-bsp0"]) ?? 0) > 1) throw failure(log, password);
  const out: Unpacked[] = [];
  walk(z, outDir, "", out);
  return out;
}

import { ArchiveError, type OpenLocked } from "./open";
import type { SevenReply, SevenRequest } from "./seven.worker";

/** One worker per archive, ended when it answers. */
export const openWithSevenZip: OpenLocked = (file, password, limit) =>
  new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./seven.worker.ts", import.meta.url), { type: "module" });
    const done = () => worker.terminate();
    worker.onmessage = ({ data }: MessageEvent<SevenReply>) => {
      done();
      if (data.ok) {
        resolve(data.files.map((f) => ({ path: f.path, size: f.data.length, bytes: async () => f.data })));
      } else if (data.reason) {
        reject(new ArchiveError(data.reason, data.message));
      } else {
        reject(new Error(`could not be opened: ${data.message}`));
      }
    };
    worker.onerror = (event) => {
      done();
      event.preventDefault();
      reject(new Error("could not be opened, because the 7-Zip engine did not load. Check your connection and try again"));
    };
    worker.postMessage({ file, password, limit } satisfies SevenRequest);
  });

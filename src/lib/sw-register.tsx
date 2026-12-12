"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

import { SAVE_PAGE } from "@/lib/offline/saved-pages";

/** Long enough that saving never competes with the page itself, or runs for someone who leaves at once. */
const SETTLE_MS = 3000;

export function ServiceWorkerRegister() {
  const path = usePathname();

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") {
      void navigator.serviceWorker
        .getRegistrations()
        .then((registrations) =>
          Promise.all(registrations.map((registration) => registration.unregister())),
        );
      return;
    }
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);

  // Asks the service worker to keep this page for offline use.
  useEffect(() => {
    if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return;
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (connection?.saveData) return;
    let timer: ReturnType<typeof setTimeout>;
    const ask = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void navigator.serviceWorker.ready.then(({ active }) => active?.postMessage({ type: SAVE_PAGE, path }));
      }, SETTLE_MS);
    };
    if (document.readyState === "complete") ask();
    else window.addEventListener("load", ask, { once: true });
    // A new worker took over: the one asked before may not have known how.
    navigator.serviceWorker.addEventListener("controllerchange", ask);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("load", ask);
      navigator.serviceWorker.removeEventListener("controllerchange", ask);
    };
  }, [path]);

  return null;
}

export type PageDates = Record<string, { print: string; date: string }>;

/** Pages whose fingerprint moved take `today`; the others keep their date, and removed pages drop out. */
export function refreshDates(saved: PageDates, prints: Record<string, string>, today: string): PageDates {
  return Object.fromEntries(
    Object.entries(prints).map(([url, print]) => [url, saved[url]?.print === print ? saved[url] : { print, date: today }]),
  );
}

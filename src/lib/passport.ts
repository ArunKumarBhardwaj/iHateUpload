// Print dimensions are millimeters. A digital-only preset has no implied paper size.
export type PhotoSpec = {
  title: string;
  pixels: [number, number];
  mm?: [number, number];
  note: string;
  url?: string;
};

export const specs: PhotoSpec[] = [
  {
    title: "India · Digital", pixels: [630, 810],
    note: "For portals requesting 630 × 810 pixels. Check the file limit on your application.",
    url: "https://mportal.passportindia.gov.in/pdf/Guidelines_for_ICAO_Compliant_Photographs_for_Passport_Applications.pdf",
  },
  {
    title: "United States · 2 × 2 in", pixels: [600, 600], mm: [50.8, 50.8],
    note: "Use an unedited photo on a plain white or off-white background. This is a print preset.",
    url: "https://travel.state.gov/en/passports/apply/help/photos.html",
  },
  {
    title: "United Kingdom · 35 × 45 mm", pixels: [413, 531], mm: [35, 45],
    note: "Printed photos must be unaltered. Crown to chin should measure 29–34 mm.",
    url: "https://www.gov.uk/photos-for-passports/photo-requirements",
  },
  {
    title: "Canada · 50 × 70 mm", pixels: [591, 827], mm: [50, 70],
    note: "For layout reference only. Canada requires an unaltered original from a commercial photographer with details on the back.",
    url: "https://www.canada.ca/en/immigration-refugees-citizenship/services/canadian-passports/photos.html",
  },
  {
    title: "ID photo · 35 × 45 mm", pixels: [630, 810], mm: [35, 45],
    note: "Generic ID size. Confirm the dimensions and editing rules with the issuer.",
  },
];

export const papers = [
  { title: "4 × 6 in", width: 101.6, height: 152.4 },
  { title: "A4", width: 210, height: 297 },
  { title: "US Letter", width: 215.9, height: 279.4 },
];

export function sheetLayout(paper: typeof papers[number], [w, h]: [number, number]) {
  const gap = 2;
  const count = (edge: number, size: number) => Math.floor((edge - 8 + gap) / (size + gap));
  const cols = count(paper.width, w), rows = count(paper.height, h);
  const left = (paper.width - cols * (w + gap) + gap) / 2;
  const top = (paper.height - rows * (h + gap) + gap) / 2;
  return Array.from({ length: rows * cols }, (_, i) => ({
    x: left + (i % cols) * (w + gap), y: top + Math.floor(i / cols) * (h + gap),
  }));
}

export function portraitCrop(source: { width: number; height: number }, [w,h]: [number,number], zoom: number, x: number, y: number) {
  const scale = Math.min(source.width / w, source.height / h) / zoom;
  const width = w * scale, height = h * scale;
  return { width, height, left: (source.width - width) * x / 100, top: (source.height - height) * y / 100 };
}

export async function printSheet(jpeg: Uint8Array, paper: typeof papers[number], mm: [number, number]) {
  const { PDFDocument, rgb } = await import("@cantoo/pdf-lib");
  const doc = await PDFDocument.create();
  const pt = 72 / 25.4;
  const page = doc.addPage([paper.width * pt, paper.height * pt]);
  const photo = await doc.embedJpg(jpeg);
  const [w,h] = mm;
  for (const {x,y} of sheetLayout(paper, mm)) {
    const box = { x: x * pt, y: y * pt, width: w * pt, height: h * pt };
    page.drawRectangle({ ...box, borderColor: rgb(.68,.68,.68), borderWidth: 0.5 });
    page.drawImage(photo, box);
  }
  return doc.save();
}

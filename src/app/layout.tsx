import type { Metadata } from "next";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";

import { SiteFooter } from "@/components/site-footer";
import { SiteNav } from "@/components/site-nav";
import { SiteSidebar } from "@/components/site-sidebar";
import { IconDefs } from "@/components/tool-icon";
import { SITE_ORIGIN } from "@/lib/site";
import { ServiceWorkerRegister } from "@/lib/sw-register";

import "./globals.css";

// The fonts live in the repo. Fetching them from Google at build time once broke
// a deployment. Each has a small extra file for accented letters and the rupee
// sign, which the browser only loads when a page needs it.
const sans = localFont({
  src: "./fonts/geist-latin.woff2",
  variable: "--font-geist",
  weight: "100 900",
});

const sansExtra = localFont({
  src: "./fonts/geist-latin-ext.woff2",
  variable: "--font-geist-extra",
  weight: "100 900",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF",
    },
  ],
});

// Headings only: sturdy and rounded, to match the drawn icons.
const display = localFont({
  src: "./fonts/gabarito-latin.woff2",
  variable: "--font-gabarito",
  weight: "400 900",
});

const displayExtra = localFont({
  src: "./fonts/gabarito-latin-ext.woff2",
  variable: "--font-gabarito-extra",
  weight: "400 900",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF",
    },
  ],
});

export const metadata: Metadata = {
  title: {
    default: "Free Online PDF & Image Tools — No Upload | iHateUpload",
    template: "%s | iHateUpload",
  },
  description:
    "Compress image, merge PDF, convert PDF to JPG, HEIC to JPG, and more — free in your browser. No upload, no signup, no watermark.",
  metadataBase: new URL(SITE_ORIGIN),
  openGraph: {
    title: "Free Online PDF & Image Tools — No Upload",
    description:
      "Compress image, merge PDF, convert PDF, HEIC to JPG, and more. Files stay on your device.",
    type: "website",
    url: SITE_ORIGIN,
    siteName: "iHateUpload",
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Online PDF & Image Tools — No Upload",
    description:
      "Compress image, merge PDF, convert PDF, HEIC to JPG — no upload.",
  },
  robots: {
    index: true,
    follow: true,
  },
  manifest: "/manifest.webmanifest",
  other: {
    "directree-verify": "directree-verify=1cd267693e324fad8ce81cc4d613668c",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${sans.variable} ${sansExtra.variable} ${display.variable} ${displayExtra.variable} h-full`}
    >
      <body className="relative flex min-h-full flex-col font-sans">
        <IconDefs />
        <SiteNav />
        <div className="group/shell flex flex-1">
          <SiteSidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <main className="relative z-10 flex-1">{children}</main>
            <SiteFooter />
          </div>
        </div>
        <ServiceWorkerRegister />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}

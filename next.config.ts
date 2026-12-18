import type { NextConfig } from "next";

// Engine files under a version-pinned path (src/lib/wasm-assets.ts) never change at that URL.
const immutable = [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }];

const nextConfig: NextConfig = {
  turbopack: {
    resolveAlias: {
      // Production builds merge Mediabunny's modules in a way that breaks its class checks, so every
      // video and audio tool fails there while `next dev` works. Its single-file build avoids the merge.
      mediabunny: "./node_modules/mediabunny/dist/bundles/mediabunny.min.mjs",
    },
  },
  transpilePackages: ["heic2any"],
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  async redirects() {
    // File Hash was folded into File Checksum, which gives SHA-256 plus four more and checks a pasted value.
    return [{ source: "/tools/file-hash", destination: "/tools/file-checksum", permanent: true }];
  },
  async headers() {
    return ["/tesseract/:path*", "/tessdata/:path*", "/pdfjs/:path*"].map((source) => ({
      source,
      headers: immutable,
    }));
  },
};

export default nextConfig;

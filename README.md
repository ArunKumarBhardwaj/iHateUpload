# iHateUpload

Free browser tools that never upload your files.

## Tools

189 tools, listed in `src/lib/tools.ts`:

- **PDF**: create, merge, split, compress, edit, annotate, sign, redact, OCR, protect, and convert to and from Word, Excel, PowerPoint, EPUB, images and more
- **Images**: convert, compress, resize, crop, join, watermark, hide private parts, strip metadata, make, compress, resize, crop, speed up, reverse, rotate, flip and split GIFs, make favicons, read QR codes and barcodes, pick colour palettes, trace logos to SVG, make photos black and white
- **Video**: convert SRT and VTT subtitles or burn them into a video, turn GIFs into MP4, make a video from a song and a picture, add music or a watermark to a video, trim, compress, convert, merge, crop, resize, rotate, mute, change speed, save as GIF, MP3 or pictures
- **Audio**: convert, trim, join, change volume or speed, remove silence, reverse
- **Files**: create and extract ZIPs, open RAR, 7z and TAR archives, lock any file with a password, get SHA-256, MD5 and other checksums, split big CSVs, merge CSVs, convert CSV to JSON and back, YAML or XML to JSON and back, Excel to CSV or JSON

Everything runs client-side. Ask, Translate and Summarize PDF send extracted text to Google Gemini; no tool uploads a file.

## Run locally

```bash
bun install
bun run dev
```

Open [http://127.0.0.1:43127](http://127.0.0.1:43127).

## Stack

Next.js, TypeScript, Tailwind CSS, shadcn/ui. Package manager: Bun.

Video and audio use [Mediabunny](https://mediabunny.dev) (MPL-2.0) and the browser's own WebCodecs. MP3 files are made with [LAME](https://lame.sourceforge.io) (LGPL), through `@mediabunny/mp3-encoder`.

## Domain

Suggested production domain: `ihateupload.com` (~$10–15/year).

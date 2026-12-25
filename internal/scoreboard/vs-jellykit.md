# iHateUpload vs jellykit.site

A new browser-only rival, first checked 2026-12-12. Same promise as ours: no upload, no account. Much wider, not deeper: it lists 551 tool pages, most of them calculators, text helpers and developer utilities.

Marks follow [vs-ihatepdf.md](vs-ihatepdf.md). Nothing here was benchmarked head to head yet, so shared tools are ❔.

## What they have (tool pages by section, 2026-12-12)

Developer 134, Images 100, Utilities 91, Text 69, PDF 64, Design 45, Media 41, Data 38, Security 36, Social 33, Business 32, Files 17. They also have favourites and recent files, and they show sponsors.

## File tools they had and we did not

Shipped 2026-12-12, 45 tools (18 of them video and audio). Their defaults were read on their site first and matched unless noted.

| Tool | Ours | Where we differ from them | Verdict |
|---|---|---|---|
| Remove Photo Metadata | Lossless for JPG, PNG, WebP; HEIC becomes JPG | Lists what was found before cleaning | ❔ |
| Hide Parts of an Image | Black, pixelate, blur | Coarse cells, because a boxed number stayed readable at 8 cells a side | ❔ |
| Watermark Images | Text, 5 spots or tiled, batch | Live preview | ❔ |
| Join, Split, Round, Social sizes | Yes | Blurred border option for social sizes | ❔ |
| Remove White Background | Everywhere or only around the outside | | ❔ |
| Image Converter, WebP to PNG, PNG to WebP, AVIF to JPG, SVG to PNG | JPG, PNG, WebP out | They also write AVIF; we do not | ❔ |
| Make a GIF | 500 ms, 480 px, loop | | ❔ |
| Favicon Generator | ICO, PNGs, Apple icon, manifest, HTML | | ❔ |
| Delete Pages, Booklet, Margins, Change Password | Yes | Deleted pages are out of the file even when a kept page links to them or shares a form (src/lib/page-tools/copy-pages.test.ts); booklets print filled form fields | ❔ |
| Extract Attachments, PDF Inspector, PDF to WebP, Text to PDF | Yes | | ❔ |
| Create ZIP, Extract ZIP, Encrypt, Decrypt | AES-256-GCM, PBKDF2-SHA-256, 600,000 rounds | The original file name is locked inside too | ❔ |
| Trim, Crop, Resize, Rotate, Mute, Speed, Convert, Compress Video | MP4 out; trim, turn and mute can copy the picture untouched | Theirs re-encodes in real time through MediaRecorder, mostly to WebM. Ours took about 1 s for a 6 s 1080p clip in Chrome on this Mac; theirs was not timed | ❔ |
| Video to GIF, Video to Images, Video to MP3 | Yes | GIF capped at 30 s, pictures at 200 | ❔ |
| Convert, Trim, Join, Volume, Speed, Remove Silence, Reverse Audio | MP3, M4A, WAV out | Theirs saves WAV only. A 30 minute WAV had its silence removed in 2.5 s | ❔ |

## Second round (2026-12-16)

Their Security, Data, QR and Design sections had file tools we lacked. Their site could not be read from the build machine this time (DNS blocked), so defaults follow common practice and are noted.

| Tool | Ours | Where we differ from them | Verdict |
|---|---|---|---|
| File Checksum | SHA-256, SHA-1, SHA-512, MD5, CRC32 in one pass; paste a checksum for MATCH or NO MATCH | Reads 8 MB slices with hash-wasm, so multi-GB disk images work (src/lib/checksum/checksum.test.ts hashes a 20 MB file in 3 slices) | ❔ |
| CSV to JSON | Header row as keys; comma, semicolon, tab or pipe detected | A cell becomes a number only when it reads back the same, so 00123 and long IDs keep their text | ❔ |
| JSON to CSV | Lists, API wrappers, single objects, JSON Lines; nested objects as a.b columns | Byte order mark, so Excel shows accents | ❔ |
| Read QR Code | jsQR at 1200 px, then 2400 px for a small code in a big photo | Names Wi-Fi password, UPI payee and amount, and the site behind a link before anything is opened | ❔ |
| Color Palette From Image | Median cut, 6 colours by default, hex, RGB, share, CSS variables, swatch PNG | Samples real pixels on a grid, so flat graphics give no blended edge colours | ❔ |

## Third round (2026-12-18)

File Hash, added the night before, did the same job as File Checksum and was folded into it; /tools/file-hash redirects.

| Tool | Ours | Where we differ from them | Verdict |
|---|---|---|---|
| Excel to CSV | Each visible sheet as Excel shows it, BOM and CRLF like Excel's CSV UTF-8 | Hidden and empty sheets left out | ❔ |
| Excel to JSON | Cell values, not formatting: 1200.5, true, 2025-01-21 | Dates read from Excel's day number, never a local Date, so India's +5:30 cannot shift them (tested in four time zones) | ❔ |
| Image to Base64 | Data URI, CSS and HTML to paste | Warns above 100 KB, where a normal link loads faster | ❔ |
| Barcode Reader | zxing-wasm: 1D, 2D and QR, up to 32 codes a picture | Engine served from our origin and kept for offline use; UPC-A shown as printed; books get ISBN-10 | ❔ |
| Extract RAR & 7Z | libarchive (WASM): RAR 4 and 5, 7z, TAR, GZ, BZ2, XZ, CAB, ISO | Worker and WASM from our origin; bad paths cleaned, 2 GB cap like Extract ZIP. Password RAR 5, 7z and ZIP (ZipCrypto and AES) through 7-Zip (7z-wasm, LGPL, own file and worker, fetched only when needed), hidden names too; "locked" and "wrong password" told apart, size checked before unpacking | ❔ |
| Merge PDF takes pictures | Photos, scans and HEIC go in as pages, in list order | Paper matches the first PDF (A4 or Letter), not the photo's size; EXIF turn applied | ❔ |
| Merge Videos | Any mix of clips into one MP4, in list order | Takes the first clip's shape (upright stays upright), others get black bars; silent clips get silence so sound stays in sync | ❔ |
| Image to SVG | Colour (4, 8, 16) or black-and-white tracing of logos and drawings | Own tracer, no download: edge blends are not counted as colours, corners stay sharp, see-through stays see-through | ❔ |
| Speed and trim together | Change Video Speed takes a start and end | One pass, one encode; sound kept as Opus where the browser has no AAC | ❔ |
| SRT to VTT, VTT to SRT | Subtitle conversion, times to the millisecond | Reads short VTT times and missing blank lines; speaker tags become "Name:"; text that would break a VTT cue is escaped | ❔ |
| YAML to JSON, JSON to YAML | Both ways, several documents become a list | Merge keys resolved, alias bombs refused; output quotes yes/on/dates so YAML 1.1 readers agree; errors give line and column in every browser | ❔ |
| Split CSV | Parts of N rows, header on each | Rows cut from the original text: quotes, separators, BOM and CRLF untouched; stops at 1,000 parts and says how many rows to pick | ❔ |
| Merge CSV | Several CSVs into one | Columns lined up by header name (any order or case), blanks for missing columns, optional file-name column, mixed separators, Excel-ready UTF-8; a file with no shared column is flagged | ❔ |
| GIF to MP4 | GIF in, H.264 MP4 out | Own GIF reader (partial frames, transparency, all disposal modes, interlacing), each frame keeps its own delay as browsers play it; tiny GIFs enlarged by whole steps so pixels stay sharp | ❔ |
| Audio to Video | Sound plus a picture into MP4 | Uses the song's own cover art when no picture is added, else a title card; wide, square, tall or the picture's shape, with a blurred fill instead of bars; 3-minute song made in 2.5 s in Chromium | ❔ |
| Black & White Image | Grey, two-tone or dots | Grey, automatic two-tone level (Otsu) or a manual one, Floyd-Steinberg dots; live preview; keeps size, file type and transparency | ❔ |
| Compress GIF | Smaller animated GIF, still moving | Keeps only changed pixels per frame, exact colours when a frame fits, merges look-alike frames, keeps loop count and see-through; optional half size and dropped frames; never returns a bigger file. Synthetic 497 KB GIF: Light 127 KB pixel-identical, Medium 40 KB, Strong + half + dropped 12 KB (Chromium, its own decoder) | ❔ |
| Resize GIF | Animated GIF at a new size | By percent or exact width; enlarging keeps hard pixel edges, shrinking averages; timing, loop count and see-through kept | ❔ |
| GIF Speed | Faster or slower GIF | 0.25× to 4×; 10 ms rounding carried so length does not drift; frames under 20 ms merged so browsers do not slow them down | ❔ |
| Reverse GIF | Backwards or boomerang GIF | Boomerang does not repeat the turning frames; timing and loop count kept | ❔ |
| Crop GIF | Drag a box on an animated GIF | Same box as Crop Image: live size in pixels, arrow keys, several GIFs at once. Pixels are kept, not resampled; timing, loop count and see-through kept. 40-frame and see-through test GIFs: every frame pixel-identical to the source area in Chromium | ❔ |
| Rotate & Flip GIF | Quarter or half turn, mirror or upside down | Whole pixels moved, so nothing is smoothed; timing, loop count and see-through kept. 40-frame test GIF: every frame pixel-identical to the expected turn in Chromium | ❔ |
| Split GIF | One PNG per frame, ZIP | Full composed frame as shown (not raw partial patches), up to 1000 frames | ❔ |
| Add Audio to Video | Music or voice-over onto a video | Video packets copied byte for byte (no re-encode, checked against the source); replace the sound or keep it with music about 9 dB under; short songs loop, long ones cut with a 2 s fade; MP4, or WebM only when the codec needs it. 6 s test clip done in about 2.5 s in Chromium | ❔ |
| Add Subtitles to Video | SRT or VTT burned into the frames, MP4 | Small, medium or large text scaled by the shorter side; bottom or top; outline or dark box; long lines wrapped; UTF-8, UTF-16 and Windows-1252 files; phone videos stored sideways come out upright; cues past the end counted in the note. Checked frame by frame against the source: frames with no cue unchanged | ❔ |
| Watermark Video | Text stamp on every frame, MP4 | Same stamp, settings and look as Watermark Images (corner, centre or all over; size, strength, slant, colour) with a live preview on the player; phone videos stored sideways come out upright with the stamp in the right corner | ❔ |
| XML to JSON, JSON to XML | Both ways, indented | Attributes as @ keys, repeated tags as lists, #text beside attributes, namespaces and CDATA kept, values stay text; bad XML or JSON names the line; keys that cannot be tag names are fixed and listed; XML read and written back gives the same JSON | ❔ |

## Gaps left

| Gap | Note |
|---|---|
| Recorders, tone and noise makers, spectrogram and waveform viewers | Skipped on purpose: they take no file or give none back |
| Media tools in Safari, Firefox and on phones | Not tested yet. Firefox has no AAC encoder, so MP4 sound is saved as Opus there |
| Recent files | Skipped on purpose: we keep no list of files. Starred and recent tools were added 2026-12-13 |
| AVIF output | No browser writes AVIF from a canvas in every engine |
| Calculators, text and developer utilities | Skipped on purpose: they take no files, so "no upload" means nothing there |

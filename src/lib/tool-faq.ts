import type { ToolId } from "@/lib/tools";

export type FaqItem = { q: string; a: string };

/** Per-tool FAQ shown on the tool page and as FAQPage JSON-LD. Answers must match what the tool really does. */
export const TOOL_FAQ: Record<ToolId, FaqItem[]> = {
  "image-to-pdf": [
    {
      q: "Are my photos uploaded when I make a PDF?",
      a: "No. The PDF is built in your browser tab from the images you pick, and the images never leave your device.",
    },
    {
      q: "Which image types can I use?",
      a: "JPG, PNG, WebP, HEIC, AVIF, GIF, BMP, SVG and TIFF, mixed in any order. Every page of a multi-page TIFF is kept.",
    },
    {
      q: "Can I choose the page size?",
      a: "Yes. Keep each page the size of its picture, or put every picture on A4 or Letter, with a margin if you want one.",
    },
    {
      q: "Can I choose the page order?",
      a: "Yes. The pages follow the order of the file list, so reorder the images before you click Create PDF.",
    },
  ],
  "png-to-pdf": [
    {
      q: "Does my PNG leave my device?",
      a: "No. The PDF is created in this browser tab, so the PNG files are never sent to a server.",
    },
    {
      q: "Can I combine several PNGs into one PDF?",
      a: "Yes. Add as many PNGs as you like and arrange them in the list. They become pages in that order.",
    },
    {
      q: "Is each page the size of its image?",
      a: "Yes, unless you choose A4 or Letter. You can also add a margin.",
    },
  ],
  "merge-pdf": [
    {
      q: "Are my PDFs uploaded to merge them?",
      a: "No. The files are combined inside your browser, so nothing is sent to a server.",
    },
    {
      q: "How do I set the order of the merged file?",
      a: "Reorder the files in the list before merging. The output follows that order, and each file keeps its own page order.",
    },
    {
      q: "How many files do I need?",
      a: "At least two. You can add more than two and merge them all into a single file.",
    },
    {
      q: "Can I add photos or scans?",
      a: "Yes. Each JPG, PNG, HEIC or other picture becomes one page, on the same paper size as your first PDF (A4 or US Letter), the right way up.",
    },
  ],
  "pdf-to-jpg": [
    {
      q: "Can I convert several PDFs to JPG at once?",
      a: "Yes. Drop as many PDFs as you like. Every page of each becomes a JPG named after its file, and you can save them all as one zip.",
    },
    {
      q: "Is my PDF sent anywhere to make the images?",
      a: "No. Each page is drawn in your browser and saved as an image on your device.",
    },
    {
      q: "What resolutions can I choose?",
      a: "72, 150, 300 or 600 DPI. The default is 150 DPI.",
    },
    {
      q: "Can I control the JPG quality and which pages are exported?",
      a: "Yes. Pick Small, Balanced or Best for quality, and type a page range like 1-3, 7 or leave it empty for every page. You can download single images or all pages as a zip.",
    },
    {
      q: "Can I get PNG instead of JPG?",
      a: "Yes. Switch the format to PNG in the options, or use the PDF to PNG tool.",
    },
  ],
  "pdf-to-word": [
    {
      q: "Is my PDF uploaded during conversion?",
      a: "No. The Word file is built in your browser tab, and the PDF stays on your device.",
    },
    {
      q: "What is the difference between Editable text and Exact layout?",
      a: "Editable text turns paragraphs, headings, lists and tables into real Word content that reflows. Exact layout places each block in a text box where it sat on the page, so it looks the same and the text is still editable but does not reflow.",
    },
    {
      q: "Can it convert scanned PDFs?",
      a: "Yes, in Editable text mode pages with no text are read with OCR in your browser. You can pick the OCR language in the options.",
    },
    {
      q: "Are comments and highlights in the PDF kept?",
      a: "Yes. Comments become Word comments on the same words, with their author, date and replies. Highlighted, underlined and struck-out text keeps that look.",
    },
    {
      q: "Is there a way to keep the pages as pictures?",
      a: "Yes. The Page images mode puts each page into the Word file as a picture. It looks the same, but the text cannot be edited.",
    },
  ],
  "pdf-to-pptx": [
    {
      q: "Is my PDF uploaded to make the slides?",
      a: "No. The PDF is read and the PowerPoint file is built in your browser tab. Nothing is sent anywhere.",
    },
    {
      q: "Can I edit the slides?",
      a: "Yes. Text lands in real text boxes with its font, size, colour and bullets, tables become real PowerPoint tables, and pictures and drawn shapes stay separate objects you can move or delete. Choose Page pictures instead if every slide must look exactly like the PDF.",
    },
    {
      q: "What slide size do I get?",
      a: "Same as the PDF page by default. You can also pick widescreen 16:9 or standard 4:3; each page is then scaled to fit and centred on its slide.",
    },
    {
      q: "Does it work on scanned PDFs?",
      a: "Yes. Pages with no text are read with OCR in your browser, in the language you pick, so the slide gets real text.",
    },
    {
      q: "Will it open in Keynote and Google Slides?",
      a: "Yes. The file is a standard .pptx, so PowerPoint, Keynote, Google Slides and LibreOffice Impress all open it.",
    },
  ],
  "summarize-pdf": [
    {
      q: "Is my PDF uploaded to summarize it?",
      a: "The PDF file never leaves your browser. Its pages are read in your tab, and only their text is sent to Google Gemini: through our server, which holds the key, or straight from your browser to Google if you use your own Gemini key.",
    },
    {
      q: "Can I trust the numbers in the summary?",
      a: "Every number, amount, date and percentage in the summary is looked up in the PDF's own text. Any figure the PDF does not show is marked with ⚠ and listed at the end, so you know what to check. Each key point also names the pages it came from.",
    },
    {
      q: "How long is the summary?",
      a: "Short gives 3 to 5 key points. Standard gives 5 to 8 and a section-by-section summary for longer files. Detailed gives up to 15 points and a summary of every main part.",
    },
    {
      q: "Which languages can it write in?",
      a: "The language the PDF is written in, or English, Spanish, French, German, Portuguese, Italian, Dutch, Polish, Turkish, Indonesian, Vietnamese, Swedish, Danish, Norwegian, Finnish, Czech, Romanian, Hungarian, Russian, Ukrainian, Greek, Hindi, Marathi or Nepali.",
    },
    {
      q: "Is it free? Is there a limit?",
      a: "Yes, it is free with no sign-up, for any number of files. Our shared key summarizes up to about 150 pages of text per file; long files are read in parts and merged. For more, pick fewer pages or paste your own free Gemini key.",
    },
    {
      q: "Does it work on scanned PDFs?",
      a: "Yes. Pages with no text are read with OCR in your browser first, then summarized.",
    },
  ],
  "translate-pdf": [
    {
      q: "Is my PDF uploaded to translate it?",
      a: "The PDF file never leaves your browser. Only its text is sent to Google Gemini to be translated: through our server, which holds the key, or straight from your browser to Google if you use your own Gemini key. The translated PDF is built in your tab.",
    },
    {
      q: "Does the translation keep the layout?",
      a: "Yes. The original words are deleted from each paragraph and table cell, and the translation is drawn in the same place, made smaller only when it would not fit. Pictures, lines, colours and tables stay as they were.",
    },
    {
      q: "Which languages can I translate into?",
      a: "English, Spanish, French, German, Portuguese, Italian, Dutch, Polish, Turkish, Indonesian, Vietnamese, Swedish, Danish, Norwegian, Finnish, Czech, Romanian, Hungarian, Russian, Ukrainian, Greek, Hindi, Marathi and Nepali. The source can be any language Gemini reads.",
    },
    {
      q: "Is it free? Is there a limit?",
      a: "Yes, it is free with no sign-up. Our shared key translates up to about 30 pages of text per file; for longer files pick fewer pages, or paste your own free Gemini key, which has no limit here.",
    },
    {
      q: "Does it work on scanned PDFs?",
      a: "Yes. Pages with no text are read with OCR first; the translation is drawn on a white patch over the scanned words.",
    },
  ],
  "pdf-to-epub": [
    {
      q: "Is my PDF uploaded to make the book?",
      a: "No. The PDF is read and the EPUB is written in your browser tab. Nothing is sent anywhere.",
    },
    {
      q: "How are the chapters made?",
      a: "From the headings. Each main heading starts a chapter, and every heading goes into the contents list. A PDF with no headings becomes one continuous book.",
    },
    {
      q: "Will it look exactly like the PDF?",
      a: "No, and that is the point: the text reflows to fit your screen and takes your reader's type size. Running headers, footers and page numbers are dropped. Magazines, forms and pages built around their layout are better left as PDF.",
    },
    {
      q: "Does it open on a Kindle?",
      a: "Yes, through Amazon's Send to Kindle, which takes EPUB files. Apple Books, Kobo, Google Play Books and most reading apps open it directly.",
    },
    {
      q: "Does it work on scanned PDFs?",
      a: "Yes. Pages with no text are read with OCR in your browser, in the language you pick.",
    },
  ],
  "pdf-to-markdown": [
    {
      q: "Is my PDF uploaded to make the Markdown?",
      a: "No. The PDF is read and the Markdown is written in your browser tab. Nothing is sent anywhere, so it is safe for contracts and notes.",
    },
    {
      q: "What comes through as Markdown?",
      a: "Headings become # to ######, paragraphs keep bold, italic and struck text, lists become - and 1. items with their nesting, tables become GitHub pipe tables, and web links stay links. Text that would read as Markdown, like a line starting with #, is escaped.",
    },
    {
      q: "What about pictures?",
      a: "One .md file has nowhere to keep them, so they are left out and the result says how many. Pick Zip with pictures to get index.md plus an images folder, linked from the Markdown.",
    },
    {
      q: "Does it work on scanned PDFs?",
      a: "Yes. Pages with no text are read with OCR in your browser, in the language you pick.",
    },
    {
      q: "Can I convert many PDFs at once?",
      a: "Yes. Add as many as you like; each becomes its own .md or zip. No daily limit and no sign-up.",
    },
  ],
  "pdf-to-html": [
    {
      q: "Is my PDF uploaded to make the HTML?",
      a: "No. The PDF is read and the page is built in your browser tab. The preview runs in a sandboxed frame on your device too.",
    },
    {
      q: "What is the difference between the three layouts?",
      a: "Flowing page writes real h1 to h6 headings, paragraphs, lists, tables and images that reflow on a phone. Exact layout pins every block at its place on a page of the same size, with selectable text. Page picture puts each page in as an image with an invisible text layer on top, so it looks identical and you can still search and copy.",
    },
    {
      q: "Is it one file?",
      a: "Yes by default: a single .html with the pictures inside it, so you can email it or open it anywhere. Choose Zip if you prefer index.html and an images folder.",
    },
    {
      q: "Is the text safe to open in a browser?",
      a: "Yes. Everything from the PDF is escaped, so text such as <script> shows as words and never runs. Only http, https, mailto and tel links are kept.",
    },
    {
      q: "Does it handle Chinese, Japanese, Korean, Arabic and Hebrew?",
      a: "Yes. The page is saved as UTF-8 with its language set, and right-to-left paragraphs get dir=rtl. Scanned pages are read with OCR in the language you pick.",
    },
  ],
  "pdf-to-excel": [
    {
      q: "Does my PDF get uploaded to find the tables?",
      a: "No. Tables are detected and the workbook is built in your browser, so the PDF stays on your device.",
    },
    {
      q: "Will numbers and dates be real Excel values?",
      a: "By default, yes. Numbers, dates and percentages become typed cells instead of text. You can turn this off in the options.",
    },
    {
      q: "How are sheets arranged?",
      a: "By default each table gets its own sheet, and a table that runs over several pages is joined into one. A bank statement becomes a Transactions sheet, with every running balance and the bank's own totals checked, plus an Account details sheet. Under More options you can pick one sheet per page or everything on one sheet.",
    },
    {
      q: "Can I get CSV instead of XLSX, or limit the pages?",
      a: "Yes. The output can be an Excel workbook or CSV files, and you can enter a page range. Scanned pages are read with OCR in your browser.",
    },
  ],
  "pdf-to-png": [
    {
      q: "Can I convert several PDFs to PNG at once?",
      a: "Yes. Drop as many PDFs as you like. Every page of each becomes a PNG named after its file, and you can save them all as one zip.",
    },
    {
      q: "Are my pages uploaded to be turned into PNG?",
      a: "No. The pages are rendered in your browser and saved on your device.",
    },
    {
      q: "What resolutions are available?",
      a: "72, 150, 300 or 600 DPI. The default is 150 DPI, and higher values give larger images.",
    },
    {
      q: "Can I convert only some pages?",
      a: "Yes. Type a page range such as 1-3, 7, or leave it empty to convert every page. You can download images one by one or as a zip.",
    },
  ],
  "compress-pdf": [
    {
      q: "Is my PDF uploaded to be compressed?",
      a: "No. Compression runs in your browser, so the file never leaves your device and there is no server queue.",
    },
    {
      q: "What do the compression levels mean?",
      a: "Light keeps images print-sharp and suits contracts and CVs. Medium makes a smaller file for email. Smallest shrinks the most, for upload portals with tight limits.",
    },
    {
      q: "Can I compress to a specific size?",
      a: "Yes. Pick a target of 100 KB, 200 KB, 500 KB, 1 MB, 2 MB or 5 MB, or enter your own. If the target can't be reached without ruining the images, you get the smallest readable version.",
    },
    {
      q: "Will the text still be selectable?",
      a: "Yes. Images are resampled and recompressed, while text, links and forms stay as they were.",
    },
  ],
  "split-pdf": [
    {
      q: "Is my PDF uploaded when I split it?",
      a: "No. The new files are built in your browser from the PDF on your device.",
    },
    {
      q: "How can I split a PDF?",
      a: "Range: custom ranges like 1-3 and 4-6 (each its own file, or all merged into one), fixed ranges of N pages, or in half. Pages: every page as its own file, or click the pages you want. Size: parts under a size in MB. Smart: Find documents, bookmarks, or a new file at each page containing your text. Thumbnails show every file before you split.",
    },
    {
      q: "Can it split a combined scan into separate documents?",
      a: "Yes. Find documents reads every page in your browser, with OCR for scans, and cuts where a new document starts: a page 1, a new title or letterhead, a new invoice or account number, a letter greeting, a change of page size or a blank separator sheet. Each cut shows why it was made, you can switch any off, and near misses are offered as extra cuts. Blank sheets are left out. Nothing is uploaded and no AI service is used.",
    },
    {
      q: "How do I get the results?",
      a: "Download the files one by one, or grab them all together as a zip.",
    },
  ],
  "extract-pages": [
    {
      q: "Does my PDF leave my device when I extract pages?",
      a: "No. The new PDF is assembled in your browser, and the original is not changed.",
    },
    {
      q: "How do I choose the pages?",
      a: "Click the page thumbnails, or type page numbers and ranges like 1-3, 7, 9-. A trailing dash means up to the last page. Tick Save each page as its own PDF to get one file per page.",
    },
    {
      q: "In what order do the pages appear?",
      a: "In their original document order, with duplicates removed.",
    },
  ],
  "protect-pdf": [
    {
      q: "Is my password or PDF sent to a server?",
      a: "No. The PDF is encrypted in your browser, so neither the file nor the password leaves your device.",
    },
    {
      q: "What encryption is used?",
      a: "AES-256. Anyone opening the file will need the password you set.",
    },
    {
      q: "Can I also limit printing or copying?",
      a: "Yes. You can switch off printing, copying, editing and annotating, and optionally set a separate owner password. If you restrict the file and leave the owner password empty, a random one is made that nobody knows.",
    },
    {
      q: "Do I have to confirm the password?",
      a: "Yes. You type it twice so a typo does not lock you out of your own file.",
    },
  ],
  "unlock-pdf": [
    {
      q: "Is my PDF or password uploaded to unlock it?",
      a: "No. The decryption happens in your browser, so the file and password stay on your device.",
    },
    {
      q: "Can it open a PDF if I forgot the password?",
      a: "No. If the file needs a password to open, you must enter the correct one. This tool does not guess or crack passwords.",
    },
    {
      q: "What about PDFs with only editing or printing restrictions?",
      a: "If the PDF opens without a password and only has owner restrictions, the tool detects that and can remove them without a password.",
    },
  ],
  "rotate-pdf": [
    {
      q: "Does my PDF get uploaded for rotating?",
      a: "No. Pages are rotated in your browser and the file stays on your device.",
    },
    {
      q: "Which turns can I apply?",
      a: "90, 180 or 270 degrees, and you can also mirror pages. You can limit it to a page range, or turn single pages by their own amount.",
    },
    {
      q: "Does rotating hurt text quality?",
      a: "No. Pages are turned, not re-rendered, so text stays text.",
    },
  ],
  "organize-pdf": [
    {
      q: "Is my PDF uploaded to rearrange it?",
      a: "No. The reordered PDF is built in your browser from the file on your device.",
    },
    {
      q: "What can I change?",
      a: "You can reorder pages and remove pages, then save the result as a new PDF.",
    },
    {
      q: "Do I need to keep at least one page?",
      a: "Yes. At least one page must remain before you can save.",
    },
  ],
  "annotate-pdf": [
    {
      q: "Can other people see and edit my comments?",
      a: "Yes. Highlights, drawings and notes are saved as standard PDF comments, so Acrobat, Preview, Edge and other readers can show them, change them and reply.",
    },
    {
      q: "Can I make the marks permanent instead?",
      a: "Yes. Pick Fixed on the page before saving. The marks become part of the page and nobody can click them away. Note texts are not kept then, only their icons.",
    },
    {
      q: "Does it work on scanned pages?",
      a: "Yes. On a scan there are no words to follow, so dragging with the highlighter marks a box. The pen, shapes and notes work the same everywhere.",
    },
    {
      q: "Is my PDF uploaded?",
      a: "No. The PDF is opened, marked and saved in your browser tab.",
    },
  ],
  "password-generator": [
    {
      q: "Where is my password stored?",
      a: "The generator uses Web Crypto in this tab. It does not save passwords. If you copy one, your device may keep it in clipboard history.",
    },
    {
      q: "Can I exclude confusing characters?",
      a: "Yes. Turn on the option to avoid similar characters such as zero and the letter O.",
    },
  ],
  "invoice-generator": [
    {
      q: "Can I add tax and a discount?",
      a: "Yes. Enter the rates and check the totals before printing.",
    },
    {
      q: "Where do my client details go?",
      a: "The invoice stays in this tab. Save a copy before closing it.",
    },
  ],
  "csv-studio": [
    {
      q: "Can I open a tab-separated file?",
      a: "Yes. CSV Studio accepts TSV as well as comma-separated data.",
    },
    {
      q: "Will it change the original file?",
      a: "No. Download a new copy when your edits are ready.",
    },
  ],
  "color-picker": [
    {
      q: "How do I keep transparency?",
      a: "Lower opacity and copy HEX, RGB or HSL. The last two digits of an eight-digit HEX color store its opacity.",
    },
    {
      q: "How do I sample a color from my screen?",
      a: "Click the color swatch and look for an eyedropper in your browser’s color picker. Availability depends on your device.",
    },
  ],
  "qr-generator": [
    {
      q: "Do these QR codes expire?",
      a: "No. The code holds the content directly. If you encode a link, its destination needs to stay available.",
    },
    {
      q: "Is a Wi-Fi QR code private?",
      a: "Anyone who can see the code can read the password. Only share it with people you trust.",
    },
  ],
  "receipt-generator": [
    {
      q: "Can I make a receipt for a cash payment?",
      a: "Yes. Choose Cash, enter the items and check the total paid before printing.",
    },
    {
      q: "Does this tool process payments?",
      a: "No. It creates a record for a payment you have already received.",
    },
  ],
  "file-inspector": [
    {
      q: "Does a matching signature prove a file is safe?",
      a: "No. A signature identifies some formats by their opening bytes. It cannot rule out harmful content.",
    },
    {
      q: "Can I inspect a file without an extension?",
      a: "Yes. Common binary formats can be recognized from the contents. Other files may be unidentified.",
    },
  ],
  "markdown-editor": [
    {
      q: "Does the preview run HTML scripts?",
      a: "No. The preview restricts embedded HTML and external content.",
    },
    {
      q: "Can I save a PDF?",
      a: "Yes. Choose the print option, then select Save as PDF in your browser.",
    },
  ],
  "gradient-generator": [
    {
      q: "Which export should I use?",
      a: "Use CSS on the web, SVG for scalable artwork or PNG for a fixed-size image.",
    },
    {
      q: "Can I add colors between the endpoints?",
      a: "Yes. Add a color stop and set its position.",
    },
  ],
  "json-formatter": [
    {
      q: "Will formatting change long IDs?",
      a: "The formatter changes whitespace outside strings. Numbers, keys and their order stay intact.",
    },
  ],
  "base64-converter": [
    {
      q: "Can I decode binary files?",
      a: "This converter works with UTF-8 text. Binary data that cannot be read as UTF-8 produces an error.",
    },
  ],
  "diff-checker": [
    {
      q: "Does the comparison include spaces?",
      a: "Yes. Changes to spaces and line breaks count as differences.",
    },
  ],
  "jwt-decoder": [
    {
      q: "Does this check whether a token is authentic?",
      a: "No. Decoding displays the supplied data without verifying the signature, issuer or expiration.",
    },
  ],
  "text-case-converter": [
    {
      q: "Which naming styles are available?",
      a: "Choose camelCase, PascalCase, snake_case or kebab-case for identifiers.",
    },
  ],
  "background-remover": [
    {
      q: "Is this automatic?",
      a: "Choose Remove background with AI for automatic subject detection. The model downloads to this device. Use Erase and Restore to fix edges.",
    },
  ],
  "image-upscaler": [
    {
      q: "Does it recover missing detail?",
      a: "AI estimates texture and can invent details. It works on images up to one megapixel at 2× or 4×. For exact pixel boundaries, use Pixel art.",
    },
  ],
  "barcode-generator": [
    {
      q: "Why is my code rejected?",
      a: "Check the length and check digit. EAN-13 accepts 12 digits or 13 with a valid check digit. UPC-A accepts 11 or 12.",
    },
  ],
  "base64-to-image": [
    {
      q: "Which images can I decode?",
      a: "PNG, JPEG, GIF, WebP, AVIF, BMP and ICO are supported when your browser can display them. SVG is excluded.",
    },
  ],
  "merge-excel": [
    {
      q: "Will my formulas and styling carry over?",
      a: "Only saved values and number formats are copied. Hidden sheets, charts, macros and styling are omitted. Recalculate and save formulas first. The combined limit is 500,000 cells.",
    },
  ],
  "pdf-studio": [
    {
      q: "Which pages are saved?",
      a: "Save PDF includes all remaining pages. Extract selected creates a separate file with only the checked pages, in the order shown.",
    },
  ],
  "social-image-maker": [
    {
      q: "How do photos fit the design?",
      a: "The picture fills the selected frame and crops from the center. The preview shows the crop.",
    },
  ],
  "collage-maker": [
    {
      q: "How do photos fit the design?",
      a: "Pictures fill each cell with a centered crop. The final row expands to use the available space.",
    },
  ],
  "word-counter": [
    {
      q: "How are characters counted?",
      a: "A combined accent or family emoji counts as one character. The count without spaces also excludes tabs and line breaks.",
    },
    {
      q: "What separates paragraphs?",
      a: "A blank line starts a new paragraph. A single line break keeps the text in the same paragraph.",
    },
  ],
  "regex-tester": [
    {
      q: "Which regex engine does this use?",
      a: "The JavaScript regular expression engine built into your browser.",
    },
    {
      q: "Why did matching stop?",
      a: "Long-running patterns and large results are limited to keep your tab responsive. Try a shorter sample or simplify the pattern.",
    },
  ],
  "create-pdf": [
    {
      q: "Is what I write saved or sent anywhere?",
      a: "No. Your words stay in this page until you close it. Save the PDF first, because nothing is kept after that.",
    },
    {
      q: "What can I put in the document?",
      a: "Titles, headings, bold, italic, coloured text, lists, quotes, links, tables and pictures, with page breaks and page numbers if you want them.",
    },
    {
      q: "Can I write in Hindi or other languages?",
      a: "Yes. Hindi, Bengali, Tamil, Urdu and other Indian scripts are drawn with their joined letters. Some readers, such as Preview on a Mac, can lose a joined letter when you copy the text out. Chinese, Japanese and Korean are not supported yet.",
    },
    {
      q: "Can I paste from Word or a website?",
      a: "Yes. Headings, lists, tables and bold text are kept. Pictures from a website are left out, because loading them would contact that site. Add those from your device instead.",
    },
  ],
  "sign-pdf": [
    {
      q: "Is my signature or document uploaded?",
      a: "No. You place the signature in your browser and the signed PDF is created on your device.",
    },
    {
      q: "How can I create a signature?",
      a: "Draw it, type it, or upload an image of it, then drag and size it on the page. You can also place a typed date or text stamp.",
    },
    {
      q: "Is this a certified digital signature?",
      a: "No. It places your signature image or text on the page like a stamp. It does not add a cryptographic certificate signature.",
    },
  ],
  "fill-pdf-form": [
    {
      q: "Is my form uploaded while I fill it?",
      a: "No. The PDF is read and filled in your browser tab, and the filled copy is made on your device. Nothing is sent anywhere.",
    },
    {
      q: "Which fields can I fill?",
      a: "Text boxes, multi-line boxes, checkboxes, radio buttons, dropdowns, list boxes and date fields. Read-only fields stay locked, character limits are kept, and required fields are marked until you fill them.",
    },
    {
      q: "Will the values show up in Acrobat, Chrome and Preview?",
      a: "Yes. Every filled field gets a fresh appearance, so the values show in Adobe Acrobat, Chrome, Edge, Firefox and macOS Preview without the viewer having to redraw anything.",
    },
    {
      q: "What does Flatten do?",
      a: "It turns the values into part of the page, so the form can no longer be changed. The text stays selectable and searchable. Choose Keep editable if someone still needs to change it.",
    },
    {
      q: "My PDF has no boxes to fill. What now?",
      a: "If a PDF has no form fields, use Edit PDF to add text anywhere on the page, or Sign PDF to add a signature.",
    },
  ],
  "edit-pdf": [
    {
      q: "Is my PDF uploaded while I edit it?",
      a: "No. Editing and saving happen in your browser tab, and scans are read with OCR on your device.",
    },
    {
      q: "Does editing a line really remove the old text?",
      a: "Yes. When you replace a line, its original letters are removed from the file instead of being covered up.",
    },
    {
      q: "What else can I add?",
      a: "You can click lines to change them, use find and replace across pages, and add text, images, highlights and rectangles.",
    },
    {
      q: "Can I edit a scanned PDF?",
      a: "Yes. Pages without selectable text are read with OCR first, which can take a while on long scans.",
    },
  ],
  "crop-pdf": [
    {
      q: "Can I crop many PDFs the same way?",
      a: "Yes. Add several PDFs and set the crop on the first one; the same crop is applied to every page of every file. A different crop per page works on one PDF at a time.",
    },
    {
      q: "Is my PDF uploaded to crop it?",
      a: "No. Cropping is done in your browser, so the file stays on your device.",
    },
    {
      q: "Can I crop each page differently?",
      a: "Yes. By default one crop box applies to all pages, and you can turn that off to set a separate box per page.",
    },
    {
      q: "How do I set the crop area?",
      a: "Drag the box on the page preview to the area you want to keep.",
    },
  ],
  "redact-pdf": [
    {
      q: "Can I redact several PDFs at once?",
      a: "Yes. Review the first file: boxes you draw are blacked out at the same spot in every file, and the kinds of personal data you accept, such as emails or PAN numbers, are found again in each of the others and blacked out too.",
    },
    {
      q: "Is my PDF sent anywhere to find sensitive data?",
      a: "No. Scanning and redaction both run in your browser, and the document never leaves your device.",
    },
    {
      q: "What can it find automatically?",
      a: "Email addresses, phone numbers, card numbers, Aadhaar, PAN, IFSC codes, bank accounts, IBAN, US SSN and dates of birth. You can also add your own words or /regex/ patterns.",
    },
    {
      q: "Is the redacted content really removed?",
      a: "Yes. The covered content is destroyed in your browser, not just painted over. You review the matches and can untick any to keep, or draw boxes by hand.",
    },
    {
      q: "Does it clean other data?",
      a: "By default it also clears the title, author and other metadata, and drops invisible text layers from untouched pages. Both can be switched off.",
    },
  ],
  "compare-pdfs": [
    {
      q: "Are my two PDFs uploaded for comparison?",
      a: "No. Both are read and compared in your browser tab.",
    },
    {
      q: "What does the comparison show?",
      a: "Side-by-side page previews that flip together, plus a line-by-line text diff you can download.",
    },
    {
      q: "Which file is on which side?",
      a: "The first file in the list is the left side, so reorder the files to swap them.",
    },
  ],
  "extract-text": [
    {
      q: "Is my file uploaded to pull out the text?",
      a: "No. Text is read, and any OCR is run, in your browser. Your files stay on your device.",
    },
    {
      q: "Does it work on scans and photos?",
      a: "Yes. With OCR turned on, scanned PDFs and PNG, JPG or WebP images are read as well. You can choose the OCR language.",
    },
    {
      q: "What do I get?",
      a: "A .txt file with the text. You can add several files at once.",
    },
  ],
  "extract-images": [
    {
      q: "Can I pull images out of several PDFs at once?",
      a: "Yes. Add as many PDFs as you like. Every image that passes the size filter is saved, named after its file, and you can download them all as one zip.",
    },
    {
      q: "Does my PDF leave my device?",
      a: "No. The embedded pictures are pulled out in your browser.",
    },
    {
      q: "What size are the extracted images?",
      a: "Each picture is saved at its own native size, not at the size it appears on the page. JPEGs are saved exactly as they sit in the PDF.",
    },
    {
      q: "Can I skip tiny images or pick only some?",
      a: "Yes. You can hide pictures below a minimum pixel size and untick any you do not want. Download one image, or a zip if there are several.",
    },
  ],
  "header-footer": [
    {
      q: "Is my PDF uploaded to add headers?",
      a: "No. The text is stamped onto the pages in your browser, so the file stays on your device.",
    },
    {
      q: "What placeholders can I use?",
      a: "Type {page} for the page number, {pages} for the total and {date} for the date. You can put text on the left, center and right.",
    },
    {
      q: "Can I choose where it appears?",
      a: "Yes. Choose header, footer or both, set size, color, bold and margin, limit it to a page range, and skip the first page.",
    },
  ],
  "pdf-to-pdfa": [
    {
      q: "Is my PDF uploaded to convert it to PDF/A?",
      a: "No. The conversion runs in your browser tab, so contracts, records and filings never leave your device.",
    },
    {
      q: "Which PDF/A should I pick?",
      a: "PDF/A-2b unless you were told otherwise: most courts, tax portals and archives accept it. Pick 1b when a system asks for PDF/A-1, and 3b when the PDF must keep attachments, as e-invoices like ZUGFeRD and Factur-X do.",
    },
    {
      q: "Is the result really valid PDF/A?",
      a: "We check our output with veraPDF, the open validator archives use. Fonts the PDF only named are embedded, colours get an sRGB profile, the XMP metadata names the PDF/A part, and scripts, hidden annotations and other things the standard forbids are removed.",
    },
    {
      q: "Will my text stay selectable?",
      a: "Yes, almost always. Only a page that cannot be fixed any other way, such as one whose font is missing with no stand-in, or see-through drawing in PDF/A-1b, is redrawn as a picture with an invisible text layer, so it still looks the same and you can search and copy it. The result says which pages, if any.",
    },
    {
      q: "Can I convert many PDFs at once, for free?",
      a: "Yes. Add as many as you like. There is no daily limit, no file cap and no sign-up.",
    },
  ],
  "pdf-to-zip": [
    {
      q: "Are my PDFs uploaded to make the ZIP?",
      a: "No. The archive is built in your browser tab. Nothing is sent anywhere.",
    },
    {
      q: "Are my PDFs changed when they go in the ZIP?",
      a: "Not when you keep files whole: each PDF is stored byte for byte, so it is identical to the original after you unzip it.",
    },
    {
      q: "Can I split every PDF into single pages inside the ZIP?",
      a: "Yes. Choose One PDF per page, or Every N pages, and each file is cut into parts that are real PDFs with selectable text. You can put each source file's parts in its own folder.",
    },
    {
      q: "How are the files named?",
      a: "With a pattern. {name} is the original name, {index} the file's number, {part} the part number padded to the same width, and {from} and {to} the page range. Duplicate names get a number instead of overwriting each other.",
    },
    {
      q: "Does compression matter?",
      a: "PDFs are already compressed, so ZIP compression saves little. Store is the fastest; Max is the smallest. The choice does not change the PDFs inside.",
    },
  ],
  "alternate-mix": [
    {
      q: "Are my PDFs uploaded to mix them?",
      a: "No. The pages are copied into a new file in your browser tab. Nothing is sent anywhere.",
    },
    {
      q: "How do I combine the front and back sides of a duplex scan?",
      a: "Add the fronts first and the backs second, then tick Reverse on the backs (or press Duplex scan). Most feeders scan the backs last page first, so the result reads front 1, back 1, front 2, back 2 and so on.",
    },
    {
      q: "Can it take more than one page per turn, or mix more than two files?",
      a: "Yes. Each file has its own pages-per-turn box, so you can alternate two pages from one file with one from another. You can add as many files as you like; they take turns in card order.",
    },
    {
      q: "What if the files have different lengths?",
      a: "Choose Keep the rest of the longer files to carry on with whatever is left, or Stop at the shortest to end after the last complete turn.",
    },
    {
      q: "Is the page content changed?",
      a: "No. Pages are copied as they are, so text stays selectable and links on the pages keep working. Links that jump to another page of the original file may not point to the right place after mixing, and bookmarks and form fields from the source files are not carried over.",
    },
  ],
  "reverse-pages": [
    {
      q: "Is my PDF uploaded to reverse it?",
      a: "No. The page order is flipped in your browser, so the file stays on your device.",
    },
    {
      q: "What exactly happens to the order?",
      a: "The last page becomes the first, and so on. There are no options to set.",
    },
    {
      q: "Is the content changed?",
      a: "No. Only the page order changes.",
    },
  ],
  "delete-blank": [
    {
      q: "Does my PDF get uploaded to find blank pages?",
      a: "No. Pages are checked in your browser and the file stays on your device.",
    },
    {
      q: "How does it decide a page is blank?",
      a: "It draws each page and drops the ones that are near-white. If no page looks blank, or every page does, it tells you instead of saving a file.",
    },
    {
      q: "Does it work on scans?",
      a: "Yes. The check looks at the rendered page, so empty scanned pages are caught too.",
    },
  ],
  "insert-blank": [
    {
      q: "Is my PDF uploaded to add a blank page?",
      a: "No. The blank page is inserted in your browser, so the file stays on your device.",
    },
    {
      q: "Where is the blank page placed?",
      a: "After the page number you enter. Use 0 to insert it at the start.",
    },
    {
      q: "Can I add more than one blank page?",
      a: "This tool inserts one blank page per run. Run it again for more.",
    },
  ],
  "invert-pdf": [
    {
      q: "Is my PDF uploaded to change its colors?",
      a: "No. The colors are changed in your browser and the file stays on your device.",
    },
    {
      q: "Which modes are there?",
      a: "Dark mode, invert, sepia and grayscale.",
    },
    {
      q: "Will the text stay selectable?",
      a: "It can. The default vector method keeps text as text. The raster method turns pages into images at a DPI you choose.",
    },
  ],
  "n-up": [
    {
      q: "Is my PDF uploaded to make n-up sheets?",
      a: "No. The sheets are built in your browser from the file on your device.",
    },
    {
      q: "How many pages fit on a sheet?",
      a: "Presets are 2, 4, 6, 9 and 16 pages per sheet, laid out in columns and rows. You can also set the grid yourself.",
    },
    {
      q: "What sheet options can I change?",
      a: "Paper (A4, Letter, Legal or A3), orientation, margin, gap, a border around each page, and whether pages fill across or down.",
    },
  ],
  "page-size": [
    {
      q: "Does my PDF leave my device when I change the page size?",
      a: "No. Every page is resized in your browser.",
    },
    {
      q: "Which sizes are available?",
      a: "A4, Letter, Legal, A3, A5, Tabloid or a custom size.",
    },
    {
      q: "What is the difference between letterbox, fit and stretch?",
      a: "Letterbox keeps the whole page and adds margins. Fit fills the sheet and clips what overflows. Stretch ignores the aspect ratio.",
    },
  ],
  "watermark-pdf": [
    {
      q: "Is my PDF uploaded to add a watermark?",
      a: "No. The watermark is drawn onto the pages in your browser, so the file stays on your device.",
    },
    {
      q: "What can I customize?",
      a: "The text (the default is CONFIDENTIAL), size, angle, color, opacity and position. You can place it once or tile it across the page.",
    },
    {
      q: "Can I limit it to some pages?",
      a: "Yes. Type a page range, or leave it empty to stamp every page. The preview shows page 1.",
    },
  ],
  "page-numbers": [
    {
      q: "Is my PDF uploaded to add page numbers?",
      a: "No. The numbers are stamped in your browser, so the file stays on your device.",
    },
    {
      q: "What number styles are there?",
      a: "1 / N, 1, Page 1, Page 1 of N and roman numerals (i). You can pick the size and the starting number.",
    },
    {
      q: "Can I skip the cover page or change the position?",
      a: "Yes. There is a skip-first-page option, and you can put the numbers at the header, footer or any corner.",
    },
  ],
  "bates-numbering": [
    {
      q: "Is my PDF uploaded for Bates numbering?",
      a: "No. The numbers are stamped in your browser, so the files stay on your device.",
    },
    {
      q: "What does a Bates number look like?",
      a: "A prefix, a zero-padded counter and an optional suffix, such as ABC000001. You set the prefix, suffix, starting number and number of digits.",
    },
    {
      q: "Does the count continue across files?",
      a: "Yes. The counter runs on from one file to the next, in the order the files are listed.",
    },
    {
      q: "Is the number real text?",
      a: "Yes. It is stamped as selectable text. You can also add a white plate behind it so it reads on dark pages.",
    },
  ],
  "repair-pdf": [
    {
      q: "Is my damaged PDF uploaded?",
      a: "No. The file is read and rebuilt in your browser tab. Nothing is sent anywhere, which matters most for files you cannot open to check what is inside.",
    },
    {
      q: "What kinds of damage can it fix?",
      a: "Broken or missing cross-reference tables, wrong pointers, junk before the PDF header, a missing end of file, damaged object streams, streams with the wrong length, a destroyed document catalog, and downloads that were cut short.",
    },
    {
      q: "How does it decide which repair to keep?",
      a: "It runs three independent rebuilds: a structural re-save that keeps bookmarks and forms, a salvage that rebuilds the page list from the pages that survived, and a rebuild from what a PDF reader can still see. Each result is reopened and the one with the most readable pages and text wins.",
    },
    {
      q: "Can it bring back pages that are not in the file any more?",
      a: "No tool can. If a download stopped early, the missing pages are simply not there. Repair keeps every page that survived, leaves out pages that were cut off, and tells you how many.",
    },
    {
      q: "Does it work on password-protected PDFs?",
      a: "Remove the password first with Unlock PDF, then repair the unlocked copy.",
    },
  ],
  "flatten-pdf": [
    {
      q: "Is my PDF uploaded to flatten it?",
      a: "No. Flattening runs in your browser, so the file stays on your device.",
    },
    {
      q: "What is the difference between the two modes?",
      a: "Form mode burns the form fields into the page so they can no longer be edited. Full mode turns every page into a picture, so nothing underneath can be copied, edited or clicked.",
    },
    {
      q: "What resolution does full flatten use?",
      a: "Between 96 and 400 DPI. The default is 150 DPI.",
    },
    {
      q: "Can it remove other things?",
      a: "Yes. You can also strip annotations, forms, metadata, JavaScript and attachments. Metadata and JavaScript removal are on by default.",
    },
  ],
  "ocr-pdf": [
    {
      q: "Can I OCR several PDFs at once?",
      a: "Yes. Add a whole batch. The language data loads once and each file gets its own searchable PDF. No daily limit, no file cap and no upload.",
    },
    {
      q: "Is my scan uploaded for OCR?",
      a: "No. The Tesseract OCR engine runs in your browser tab, so your pages stay on your device.",
    },
    {
      q: "Which languages are supported?",
      a: "English, Hindi, English + Hindi, Spanish, French, German, Portuguese, Italian, Arabic, Bengali and Chinese.",
    },
    {
      q: "What does the result look like?",
      a: "The original pages stay as images with an invisible text layer on top, so you can search and copy. You can output the searchable PDF, a text file, or both.",
    },
    {
      q: "Is OCR fast?",
      a: "It runs on your own device, so long scans take a while. By default it skips pages that already have selectable text.",
    },
  ],
  "strip-metadata": [
    {
      q: "Is my PDF uploaded to remove its metadata?",
      a: "No. The properties are cleared in your browser, so the file stays on your device.",
    },
    {
      q: "What is removed?",
      a: "Hidden document properties such as author and title. To see or change individual fields instead, use the Edit Metadata tool.",
    },
    {
      q: "Does it change how the pages look?",
      a: "No. Only the document properties change.",
    },
  ],
  "edit-metadata": [
    {
      q: "Is my PDF uploaded to edit its properties?",
      a: "No. The properties are read and written in your browser, so the file stays on your device.",
    },
    {
      q: "Which fields can I change?",
      a: "Title, author, subject, keywords, creator, producer, creation and modified dates, and custom properties.",
    },
    {
      q: "What about the XMP data?",
      a: "You can update it to match your edits or remove it. The standard Info properties and the XMP packet are kept in agreement.",
    },
    {
      q: "Can I clear everything at once?",
      a: "Yes. Use Strip everything to empty all fields.",
    },
  ],
  "ask-pdf": [
    {
      q: "Is my PDF uploaded when I use Ask PDF?",
      a: "The PDF file itself is not uploaded. Its text is extracted in your browser, and that text plus your chat messages are sent to Google Gemini to produce answers.",
    },
    {
      q: "Does the text go through your server?",
      a: "By default, yes: the text and chat pass through our server to Google. If you enter your own Gemini key, they go straight from your browser to Google instead, without our server.",
    },
    {
      q: "How many PDFs can I ask about, and does it remember the conversation?",
      a: "Up to 10 PDFs at once, with follow-up questions in the same chat. The model is told to answer only from the documents and to name the file and page it used.",
    },
    {
      q: "Can it read scanned PDFs?",
      a: "Not directly. It needs selectable text, so run a scanned PDF through OCR PDF first. Very long documents are cut to fit a text limit.",
    },
  ],
  "word-to-pdf": [
    {
      q: "Is my Word file uploaded?",
      a: "No. The .docx is read and the PDF is built in your browser tab, so the document stays on your device.",
    },
    {
      q: "Will it match Microsoft Word exactly?",
      a: "Not always. The layout is a close approximation and complex documents may differ from what Word would produce.",
    },
    {
      q: "Which files are accepted?",
      a: "Modern .docx files. You can convert more than one at a time.",
    },
  ],
  "excel-to-pdf": [
    {
      q: "Is my spreadsheet uploaded?",
      a: "No. The workbook is read and the PDF is drawn in your browser, so it stays on your device.",
    },
    {
      q: "Which spreadsheet formats work?",
      a: "Excel .xlsx, .xls (Excel 97-2003), .xlsm and .xlsb files, and OpenDocument .ods from LibreOffice. Hindi, Marathi, Bengali, Gujarati, Punjabi, Odia, Tamil, Telugu, Kannada, Malayalam and Urdu print in their own scripts, and text typed in Kruti Dev is converted to Unicode.",
    },
    {
      q: "What can I control in the PDF?",
      a: "Which sheets to include, paper size, orientation and margins, an optional title and footer, zebra shading, and whether to shrink text to fit the page width or wrap it.",
    },
  ],
  "pptx-to-pdf": [
    {
      q: "Is my presentation uploaded?",
      a: "No. The .pptx is read and the PDF is made in your browser tab, so the slides stay on your device.",
    },
    {
      q: "What ends up in the PDF?",
      a: "One page per slide, with shapes, pictures and backgrounds drawn and text kept as real selectable text.",
    },
    {
      q: "Are hidden slides included?",
      a: "Not by default. There is an option to include slides marked hidden.",
    },
  ],
  "markdown-to-pdf": [
    {
      q: "How do I convert an MD file to PDF?",
      a: "Add the .md file, or paste the Markdown text, and click Create PDF. It is free, with no sign-up.",
    },
    {
      q: "Is my Markdown file uploaded?",
      a: "No. The text is read and the PDF is drawn in your browser, so it stays on your device.",
    },
    {
      q: "What formatting is supported?",
      a: "Headings, bold, italic, strikethrough, links, nested lists, checklists, quotes, tables and code blocks, plus LaTeX math between dollar signs. The text in the PDF can be selected and searched.",
    },
    {
      q: "Do images in the Markdown show up?",
      a: "Pictures embedded in the file as data are drawn. Pictures that link to a website or a folder show their description instead, because this tool does not load anything from outside your file.",
    },
    {
      q: "What can I adjust?",
      a: "Paper size, orientation, margins, font (sans, serif or mono), font size, line spacing, a table of contents and numbered headings.",
    },
    {
      q: "Can I see the formatting while I write?",
      a: "Yes, in our Markdown Editor, which shows a live preview next to the text. Download the .md file there and convert it here.",
    },
  ],
  "csv-to-pdf": [
    {
      q: "Is my CSV uploaded?",
      a: "No. The file is read and the PDF is drawn in your browser, so the data stays on your device.",
    },
    {
      q: "Can I shape the table before printing?",
      a: "Yes. You can sort by a column, filter rows by text, and hide columns, with a preview before you create the PDF.",
    },
    {
      q: "What page options are there?",
      a: "Paper size, orientation and margins, an optional title and footer, and zebra shading. Tables default to landscape.",
    },
  ],
  "epub-to-pdf": [
    {
      q: "Is my book uploaded?",
      a: "No. The EPUB is opened and the PDF is made in your browser tab, so it stays on your device.",
    },
    {
      q: "Can it convert books with DRM?",
      a: "No. Copy-protected books from shops are encrypted, and this tool does not break that. It tells you when a book is protected.",
    },
    {
      q: "What is kept from the book?",
      a: "Text with its styles, headings, lists, tables, pictures and the cover. The contents become PDF bookmarks, and links between chapters and notes still work. The book's own fonts are replaced by the typeface you pick, and vector drawings are left out.",
    },
    {
      q: "Can I make the text larger?",
      a: "Yes. Pick the paper, margins, typeface, text size and line spacing before you convert.",
    },
  ],
  "html-to-pdf": [
    {
      q: "Is my HTML file uploaded?",
      a: "No. The file is read and the PDF is made in your browser tab, so it stays on your device.",
    },
    {
      q: "Do scripts run?",
      a: "No. Scripts are not run. The text and headings of the page are converted.",
    },
    {
      q: "Can I convert a live web address?",
      a: "No. This tool takes an HTML file from your device, not a URL.",
    },
  ],
  "scan-to-pdf": [
    {
      q: "Are my scans uploaded?",
      a: "No. The camera image or photo is processed and the PDF is built in your browser, so the pages stay on your device.",
    },
    {
      q: "How does it clean up the page?",
      a: "It can detect the page corners automatically, which you can drag to adjust, and correct the perspective. Filters are Original, Document, B&W, Grayscale and Photo, with brightness and contrast controls.",
    },
    {
      q: "Can the PDF be searchable?",
      a: "Yes. A searchable text layer made with OCR is on by default, and you can choose the language.",
    },
    {
      q: "Which page sizes can I pick?",
      a: "A4, Letter or Original. You can also rotate and reorder the pages.",
    },
  ],
  "heic-to-jpg": [
    {
      q: "Are my iPhone photos uploaded?",
      a: "No. The HEIC photos are converted in your browser, so they never leave your device.",
    },
    {
      q: "Can I convert many at once?",
      a: "Yes. Add several HEIC or HEIF photos and download the JPG files.",
    },
    {
      q: "What about HEIC files that are secretly JPG?",
      a: "Files that are already JPEG inside are recognized and passed through the normal JPG path.",
    },
  ],
  "heic-to-pdf": [
    {
      q: "Are my iPhone photos uploaded to make the PDF?",
      a: "No. The photos are converted and the PDF is built in your browser tab, so they stay on your device.",
    },
    {
      q: "Can I put several photos in one PDF?",
      a: "Yes. Add multiple HEIC photos and they become pages in one PDF.",
    },
    {
      q: "Can I choose the page order?",
      a: "Yes. The pages follow the order in the file list, so reorder before creating the PDF.",
    },
  ],
  "compress-image": [
    {
      q: "Are my images uploaded to be compressed?",
      a: "No. Compression runs in your browser, so the images stay on your device.",
    },
    {
      q: "Which formats work and how much does it shrink?",
      a: "JPG, PNG and WebP. Images are limited to 1920 pixels on the longest side and compressed toward about 1 MB. The savings depend on the image.",
    },
    {
      q: "What if the result is not smaller?",
      a: "Then the original file is kept, so you never get a bigger file back.",
    },
    {
      q: "Can I hit an exact size?",
      a: "Use the Compress Image to Size tool for a target such as 100 KB or 200 KB.",
    },
  ],
  "resize-image": [
    {
      q: "Are my images uploaded to resize them?",
      a: "No. Resizing happens in your browser, so the images stay on your device.",
    },
    {
      q: "How do I choose the new size?",
      a: "Set a maximum edge in pixels: 1920, 1280, 800 or 640, or a custom value from 16 to 10000. The longest side is scaled to that and the proportions are kept.",
    },
    {
      q: "Will it enlarge small images?",
      a: "No. Only images larger than the maximum edge are scaled down.",
    },
    {
      q: "What format do I get back?",
      a: "PNG files stay PNG. Other images are saved as JPG.",
    },
  ],
  "webp-to-jpg": [
    {
      q: "Are my WebP files uploaded?",
      a: "No. They are converted in your browser, so the images stay on your device.",
    },
    {
      q: "What happens to transparent areas?",
      a: "JPG has no transparency, so transparent areas are filled with white.",
    },
    {
      q: "Can I convert a batch?",
      a: "Yes. Add several WebP images and download the JPG files.",
    },
  ],
  "png-to-jpg": [
    {
      q: "Are my PNGs uploaded?",
      a: "No. The conversion happens in your browser, so the images stay on your device.",
    },
    {
      q: "What happens to transparent areas?",
      a: "JPG has no transparency, so transparent areas are filled with white.",
    },
    {
      q: "Why convert PNG to JPG?",
      a: "JPG files are usually smaller, and more apps and forms accept them. The conversion is lossy, so fine detail can soften slightly.",
    },
  ],
  "jpg-to-png": [
    {
      q: "Are my JPGs uploaded?",
      a: "No. The conversion happens in your browser, so the images stay on your device.",
    },
    {
      q: "Will the image quality improve?",
      a: "No. PNG is lossless, so it keeps the pixels as they are, but it cannot restore detail already lost in the JPG. The file is usually larger.",
    },
    {
      q: "Can I convert several images at once?",
      a: "Yes. Add multiple JPG or JPEG files and download the PNG files.",
    },
  ],
  "jpg-to-webp": [
    {
      q: "Are my images uploaded?",
      a: "No. They are converted to WebP in your browser, so they stay on your device.",
    },
    {
      q: "Which inputs are accepted?",
      a: "JPG and PNG images.",
    },
    {
      q: "Does every browser support WebP output?",
      a: "Most do. If your browser cannot encode WebP, the tool reports it instead of giving you a wrong file.",
    },
  ],
  "crop-image": [
    {
      q: "Is my photo uploaded to crop it?",
      a: "No. Cropping happens in your browser tab, so the photo stays on your device.",
    },
    {
      q: "How do I choose the area?",
      a: "Drag the crop box over the photo, then click Crop image.",
    },
    {
      q: "What format is the cropped file?",
      a: "It keeps the format of the original: JPG, PNG or WebP.",
    },
  ],
  "rotate-image": [
    {
      q: "Is my photo uploaded to rotate it?",
      a: "No. Rotating happens in your browser tab, so the photo stays on your device.",
    },
    {
      q: "What can I do to the photo?",
      a: "Turn it 90, 180 or 270 degrees, and flip it horizontally or vertically.",
    },
    {
      q: "Can I rotate many photos at once?",
      a: "Yes. Add several photos and the same turn or flip is applied to each. They keep their original format.",
    },
  ],
  "batch-image-studio": [
    { q: "Will small images be enlarged?", a: "No. The longest side is a maximum. Smaller images keep their dimensions, and every image keeps its aspect ratio." },
    { q: "How do I keep transparency?", a: "Choose PNG or WebP. JPG fills transparent areas with the background color you pick. Animated images export as a single frame." },
  ],
  "resume-builder": [
    { q: "Can applicant tracking systems read the PDF?", a: "The PDF uses selectable text, one column and familiar section headings. You can copy the text from the PDF to check the reading order. Different hiring systems may interpret it differently." },
    { q: "What can I import from RenderCV?", a: "Open a YAML file to import contact details, GitHub, LinkedIn, summary, skills, experience, projects, open source and education. Custom sections and detailed styling are skipped. Export YAML for RenderCV or save a JSON draft to preserve your edits." },
    { q: "Where is my resume saved?", a: "Edits stay in this tab. Save a draft to your device to continue editing later. Send the PDF to employers and keep the draft private." },
  ],
  "image-to-text": [{ q: "Can I paste screenshots?", a: "Yes. Paste an image from the clipboard, select its language and click Extract text." }],
  "image-to-excel": [{ q: "What if two columns are joined?", a: "Click between them in the preview to split them. Use the × above a divider to merge columns. Set up columns before editing cells." }],
  "signature-generator": [{ q: "Can I sign a PDF with the PNG?", a: "Yes. Open Sign PDF, choose Photo or image and select the downloaded signature. A signature image does not provide cryptographic verification." }],
  "passport-photo": [
    { q: "Will my passport photo be accepted?", a: "This tool sets dimensions only. Check the issuing authority’s rules for face size, background, editing and printing." },
    { q: "How do I print at the right size?", a: "Select the matching paper and print the PDF at 100% or Actual size. Turn off Fit to page and measure the first copy before cutting." },
  ],
  "exam-photo": [
    {
      q: "Is my photo or signature uploaded?",
      a: "No. Both are resized and compressed inside this browser tab, so your photo never leaves your phone or computer.",
    },
    {
      q: "How do I know the portal will accept the file?",
      a: "After making each file, the tool reads the finished JPG back and checks its format, file size in KB and pixel size against the rules for your exam. Download when every line has a green tick.",
    },
    {
      q: "My signature is under the minimum KB. What happens?",
      a: "Small, plain images often come out below a 10 or 20 KB floor. The tool raises the quality first and, if that is not enough, adds empty comment data to the file so it meets the floor without changing any pixel.",
    },
    {
      q: "Can I print my name and date on the photo?",
      a: "Yes. For exams that ask for it, type your name and the photo date and they are printed in a white band under your face, inside the required size.",
    },
  ],
  "compress-to-size": [
    {
      q: "Is my photo uploaded to reach a size?",
      a: "No. The photo is compressed in your browser, so it stays on your device.",
    },
    {
      q: "Which sizes can I aim for?",
      a: "Presets of 50, 100, 200, 500 KB or 1 MB, or a custom value between 20 KB and 8192 KB.",
    },
    {
      q: "How does it reach the target?",
      a: "It lowers the JPG quality and, if that is not enough, reduces the dimensions. If the target cannot be met, you get an error instead of an oversized file.",
    },
    {
      q: "What format is the output?",
      a: "JPG. A JPG that is already under the target is returned unchanged.",
    },
  ],
  "remove-photo-metadata": [
    {
      q: "Is my photo uploaded to remove its data?",
      a: "No. The photo is read and cleaned in your browser tab, so it never leaves your device.",
    },
    {
      q: "What gets removed?",
      a: "GPS location, dates, camera and phone model, serial numbers, editing software, captions and owner names, plus embedded thumbnails. The main ones are listed for each photo before you clean it.",
    },
    {
      q: "Does the picture lose quality?",
      a: "JPG, PNG and WebP photos keep every pixel: only the hidden data is cut out, and the photo still shows the right way up. HEIC photos are converted to a high quality JPG.",
    },
  ],
  "redact-image": [
    {
      q: "Is my screenshot uploaded?",
      a: "No. The boxes are drawn and the picture is saved inside your browser tab.",
    },
    {
      q: "Can someone uncover what I hid?",
      a: "Not from a black box: those pixels are replaced in the saved file. Pixelate and blur also drop the detail, but short text such as a PIN can sometimes be guessed from any mosaic, so use black for secrets.",
    },
    {
      q: "Is the location in my photo removed too?",
      a: "Yes. The picture is redrawn when it is saved, which leaves out GPS, camera and date details.",
    },
    {
      q: "Can I use the keyboard?",
      a: "Yes. Press Add box, then use the arrow keys to move it, Shift and arrows to resize it, and Delete to remove it.",
    },
  ],
  "watermark-image": [
    {
      q: "Are my photos uploaded?",
      a: "No. The text is drawn onto each photo in your browser.",
    },
    {
      q: "Can I watermark many photos at once?",
      a: "Yes. Add as many as you like. The text scales with each photo, so it looks the same on big and small ones.",
    },
    {
      q: "What format do I get back?",
      a: "The same as you put in for JPG, PNG and WebP. HEIC and BMP are saved as JPG, and GIF and AVIF as PNG.",
    },
  ],
  "join-images": [
    {
      q: "Are my pictures uploaded to join them?",
      a: "No. They are drawn onto one canvas in your browser and saved from there.",
    },
    {
      q: "Can I change the order?",
      a: "Yes. The result follows the order of the cards, so move them before you press Join images.",
    },
    {
      q: "Why is one picture smaller than before?",
      a: "With Match sizes on, bigger pictures are scaled down so the edges line up. Nothing is scaled up in a stack or a row. Turn it off to keep every picture at its own size.",
    },
    {
      q: "What format is the result?",
      a: "JPG when every picture is a JPG, HEIC or BMP, otherwise PNG.",
    },
  ],
  "split-image": [
    {
      q: "Is my picture uploaded?",
      a: "No. It is cut into tiles in your browser.",
    },
    {
      q: "How do I make an Instagram grid?",
      a: "Choose 3 x 3 and post the highest number first, so tile 1 lands at the top left of your profile.",
    },
    {
      q: "Are any pixels lost between tiles?",
      a: "No. The tiles cover the picture exactly. When the size does not divide evenly, some tiles are one pixel wider than others.",
    },
  ],
  "remove-white-background": [
    {
      q: "Is my logo or signature uploaded?",
      a: "No. The background is removed in your browser.",
    },
    {
      q: "Does this work on photos of people?",
      a: "No. It removes one plain colour, so it suits logos, signatures, stamps and products on a plain backdrop. It does not find the outline of a person.",
    },
    {
      q: "White parts inside my logo disappeared. How do I keep them?",
      a: "Choose Only around the outside. Then white is removed only where it touches the edge of the picture.",
    },
    {
      q: "What is the output format?",
      a: "PNG, because JPG cannot store a see-through background.",
    },
  ],
  "photo-editor": [
    {
      q: "Can I edit several photos together?",
      a: "Yes. The preview shows the first photo. The same settings apply to each picture, with crops centered on each one.",
    },
    {
      q: "How do I keep a transparent background?",
      a: "Save as PNG or WebP. JPG fills transparent areas with white.",
    },
  ],
  "screenshot-studio": [
    {
      q: "Can I frame a screenshot without showing a window bar?",
      a: "Choose None under Frame. The background, padding, rounded corners and shadow still apply.",
    },
    {
      q: "Does the frame hide private details?",
      a: "No. Use Redact Image to cover sensitive information before you frame a screenshot.",
    },
  ],
  "round-image": [
    {
      q: "Is my photo uploaded?",
      a: "No. It is cropped in your browser.",
    },
    {
      q: "Which part of the photo is in the circle?",
      a: "The middle. If the face is off to one side, crop the photo first with Crop Image.",
    },
    {
      q: "Why do I get a PNG?",
      a: "The corners are see-through, and JPG cannot store that.",
    },
  ],
  "black-white-image": [
    {
      q: "Is my photo uploaded?",
      a: "No. It is changed in your browser and never leaves your device.",
    },
    {
      q: "What is the difference between the three looks?",
      a: "Grey keeps every shade, like a black and white photo. Black and white uses only pure black and pure white, good for scans, signatures and stencils. Dots also uses only black and white, but spreads dots to keep the shading, like a newspaper print.",
    },
    {
      q: "How is the black and white level chosen?",
      a: "By default it is picked from each picture, at the point that best separates dark from light. Turn that off to set it yourself.",
    },
    {
      q: "Does it change the size or format?",
      a: "No. Each picture keeps its size and file type, and see-through areas stay see-through.",
    },
  ],
  "social-image": [
    {
      q: "Is my photo uploaded?",
      a: "No. It is resized in your browser. Posting it is up to you.",
    },
    {
      q: "Will my photo be stretched?",
      a: "No. Fill crops the edges that hang over, and Show the whole photo adds a blurred or plain border.",
    },
    {
      q: "Which sizes are there?",
      a: "Instagram post, portrait and story, X post and header, LinkedIn post and banner, YouTube thumbnail and banner, and the 1200 x 630 link preview size that most apps show when you share a web page.",
    },
  ],
  "convert-image": [
    {
      q: "Are my images uploaded to convert them?",
      a: "No. Each one is opened and saved again in your browser.",
    },
    {
      q: "Which formats can I open?",
      a: "JPG, PNG, WebP, AVIF, GIF, BMP, SVG and HEIC. You can mix them in one batch. TIFF and camera RAW files are not supported in most browsers.",
    },
    {
      q: "What happens to animated GIFs?",
      a: "You get the first frame as a still picture.",
    },
    {
      q: "What happens to see-through areas?",
      a: "PNG and WebP keep them. JPG has no transparency, so they are filled with the colour you pick, white by default.",
    },
  ],
  "webp-to-png": [
    {
      q: "Are my WebP images uploaded?",
      a: "No. They are converted in your browser.",
    },
    {
      q: "Is transparency kept?",
      a: "Yes. See-through areas stay see-through in the PNG.",
    },
    {
      q: "Why is the PNG bigger?",
      a: "PNG stores every pixel exactly, while WebP usually throws some detail away to stay small.",
    },
  ],
  "png-to-webp": [
    {
      q: "Are my PNG images uploaded?",
      a: "No. They are converted in your browser.",
    },
    {
      q: "Is transparency kept?",
      a: "Yes. WebP supports see-through areas.",
    },
    {
      q: "Does it lose quality?",
      a: "A little. It saves at quality 90, which looks the same to most eyes at a much smaller size. Use Image Converter to choose another quality.",
    },
    {
      q: "Why did it fail in my browser?",
      a: "Some browsers, such as Safari, can show WebP but not write it. The tool tells you when that happens. Chrome, Edge and Firefox work.",
    },
  ],
  "avif-to-jpg": [
    {
      q: "Are my AVIF images uploaded?",
      a: "No. They are converted in your browser.",
    },
    {
      q: "What happens to see-through areas?",
      a: "They become white, because JPG has no transparency. Use Image Converter to pick PNG or another colour.",
    },
    {
      q: "Which browsers can open AVIF?",
      a: "Current versions of Chrome, Edge, Firefox and Safari. An old browser says the picture could not be opened.",
    },
  ],
  "svg-to-png": [
    {
      q: "Is my SVG uploaded?",
      a: "No. It is drawn in your browser.",
    },
    {
      q: "Will the PNG be blurry?",
      a: "No. The drawing is redrawn at the size you choose instead of being stretched.",
    },
    {
      q: "Why does my text look different?",
      a: "An SVG can name a font it does not include. If that font is not on your device, another one is used. Convert the text to outlines first to keep it exact.",
    },
    {
      q: "How big can it get?",
      a: "Up to 16,384 pixels wide, or less on phones that cannot hold a picture that big. The result says so when it was limited.",
    },
  ],
  "make-gif": [
    {
      q: "Are my pictures uploaded?",
      a: "No. The GIF is built in your browser, and there is no watermark.",
    },
    {
      q: "Why do colours look a little different?",
      a: "A GIF can hold 256 colours per frame, so photos lose some shades.",
    },
    {
      q: "How do I make the file smaller?",
      a: "Use a smaller width or fewer pictures. Width makes the biggest difference.",
    },
    {
      q: "What if my pictures have different shapes?",
      a: "The first picture sets the shape. The others are shown whole with white space around them, or fill the frame.",
    },
  ],
  "favicon-generator": [
    {
      q: "Is my logo uploaded?",
      a: "No. Every icon is drawn in your browser.",
    },
    {
      q: "What do I get?",
      a: "A ZIP with favicon.ico (16, 32 and 48 pixels), PNG icons at 16, 32, 192 and 512, a 180 pixel Apple touch icon, a web manifest, and a file with the HTML to paste. The .ico is also offered by itself.",
    },
    {
      q: "What size should my logo be?",
      a: "Square and at least 512 pixels, or an SVG. A logo that is not square is centered with empty space around it.",
    },
  ],
  "delete-pages": [
    {
      q: "Is my PDF uploaded to delete pages?",
      a: "No. The new PDF is made in your browser.",
    },
    {
      q: "Can deleted pages be recovered from the new file?",
      a: "No. The pages you keep are copied into a new PDF, so the deleted ones are not in it. Your original file is not changed.",
    },
    {
      q: "Are bookmarks kept?",
      a: "No. Links to web pages and the text on each page stay, but the bookmark list is not copied, and links from one page to another stop working.",
    },
  ],
  "pdf-booklet": [
    {
      q: "Is my PDF uploaded?",
      a: "No. The booklet is arranged in your browser.",
    },
    {
      q: "How do I print it?",
      a: "Print on both sides and choose to flip on the short edge. Then stack the sheets, fold them in half and staple the fold.",
    },
    {
      q: "Why are there blank pages?",
      a: "Each sheet holds four pages. If your page count does not divide by four, blanks are added at the end.",
    },
    {
      q: "Can I make a booklet that reads right to left?",
      a: "Yes. Choose Opens from right for Urdu, Arabic, Hebrew or manga.",
    },
  ],
  "pdf-margins": [
    {
      q: "Is my PDF uploaded?",
      a: "No. The margins are added in your browser.",
    },
    {
      q: "Does the text stay selectable?",
      a: "Yes. The page is moved, not turned into a picture, so text, links and form fields keep working.",
    },
    {
      q: "Will it still print on A4?",
      a: "Choose Keep page size, shrink content. The page stays the same size and its content gets smaller to make room.",
    },
    {
      q: "What does swapping on even pages do?",
      a: "In double-sided printing the spine is on the left of one page and the right of the next. Swapping keeps the wide margin at the spine.",
    },
  ],
  "change-pdf-password": [
    {
      q: "Is my PDF or password uploaded?",
      a: "No. The PDF is opened and locked again in your browser, and neither the file nor the passwords are sent anywhere.",
    },
    {
      q: "Do I need the old password?",
      a: "Yes, if the PDF asks for one to open. This tool does not guess or break passwords.",
    },
    {
      q: "Are print and copy limits kept?",
      a: "No. The new copy allows everything once it is open. Use Protect PDF to set limits.",
    },
    {
      q: "How strong is the new lock?",
      a: "It uses AES-256, the strongest encryption in the PDF standard. A long password matters most.",
    },
  ],
  "extract-attachments": [
    {
      q: "Is my PDF uploaded?",
      a: "No. The attached files are read in your browser.",
    },
    {
      q: "What counts as an attachment?",
      a: "Files embedded in the PDF, including ones behind a paperclip icon on a page. E-invoices such as ZUGFeRD and Factur-X carry their XML this way.",
    },
    {
      q: "Can I get the pictures on the pages?",
      a: "Those are not attachments. Use Extract Images for them.",
    },
    {
      q: "Are the files safe to open?",
      a: "Treat them like email attachments. Open them only if you trust whoever sent the PDF.",
    },
  ],
  "pdf-privacy-check": [
    {
      q: "Is my PDF uploaded?",
      a: "No. The check and the cleaned copy are both made in your browser.",
    },
    {
      q: "What does it look for?",
      a: "Text that can still be copied from under a box or a white patch, redaction marks that were never applied, text left in older saves, switched-off layers, comments, attached files, photo locations, author and software details, and scripts. It also counts personal details on the pages, such as Aadhaar, PAN and card numbers.",
    },
    {
      q: "What changes in the cleaned copy?",
      a: "Hidden details, comments, attachments, scripts and older versions are taken out. Pages with hidden text become pictures, so nothing can be copied from them. Other pages keep their text, links and form fields.",
    },
    {
      q: "What can it miss?",
      a: "It does not read words inside pictures, or text covered by a patterned picture. Look through scans and photos yourself.",
    },
  ],
  "pdf-info": [
    {
      q: "Is my PDF uploaded?",
      a: "No. The report is written in your browser.",
    },
    {
      q: "What does it show?",
      a: "The PDF version, page count and sizes, fonts and whether they are embedded, encryption, scripts, forms, attachments, and details such as author and dates.",
    },
    {
      q: "Can it check a locked PDF?",
      a: "Not without opening it. Use Unlock PDF with the password first.",
    },
  ],
  "pdf-to-tiff": [
    {
      q: "Is my PDF uploaded?",
      a: "No. Every page is drawn and saved in your browser.",
    },
    {
      q: "Do I get one file or many?",
      a: "One TIFF with every page in order, which is what fax and document systems expect. You can also save one TIFF per page.",
    },
    {
      q: "Which resolution should I pick?",
      a: "200 DPI suits most documents. Use 300 DPI for printing or text recognition, and 600 DPI for fine detail.",
    },
    {
      q: "Can I fax the result?",
      a: "Yes. Pick Fax. The pages become black and white, 1728 dots wide, with Group 4 compression, which online fax services accept.",
    },
    {
      q: "Is any quality lost?",
      a: "Colour and grey pages are stored without loss at the resolution you pick. Black and white pages keep only pure black and white, so photos turn into dots.",
    },
  ],
  "tiff-to-pdf": [
    {
      q: "Is my TIFF uploaded?",
      a: "No. It is read and converted in your browser.",
    },
    {
      q: "Are all the pages of a multi-page TIFF kept?",
      a: "Yes. Each page of the TIFF becomes a page of the PDF, in the same order and at its real paper size when the file states one.",
    },
    {
      q: "Does it open fax files?",
      a: "Yes. It reads fax Group 3 and Group 4, LZW, Deflate, PackBits, JPEG and uncompressed TIFFs.",
    },
    {
      q: "Is quality lost?",
      a: "No. The pixels are stored exactly, except that 16-bit and CMYK files are brought down to normal screen colours.",
    },
    {
      q: "Can I search the text afterwards?",
      a: "A scan is a picture of text. Continue with OCR PDF to make it searchable.",
    },
  ],
  "svg-to-pdf": [
    {
      q: "Is my SVG uploaded?",
      a: "No. It is read and converted in your browser.",
    },
    {
      q: "Does the drawing stay sharp?",
      a: "Yes. Shapes, lines and plain gradients become real PDF shapes, so they stay sharp at any zoom and in print.",
    },
    {
      q: "Is everything kept as shapes?",
      a: "Not always. A drawing that uses text, embedded pictures, shadows, masks or other effects is saved as a picture 4096 pixels on its longest side. The result tells you when that happens.",
    },
    {
      q: "How do I keep the text sharp too?",
      a: "Convert the text to outlines in your design app first. The whole drawing can then stay as shapes.",
    },
  ],
  "gif-to-pdf": [
    {
      q: "Are my GIFs uploaded?",
      a: "No. The PDF is made in your browser.",
    },
    {
      q: "What happens to an animated GIF?",
      a: "A PDF page cannot move, so the first frame is used.",
    },
    {
      q: "Is quality lost?",
      a: "No. Every pixel is stored exactly. See-through areas show as white paper.",
    },
    {
      q: "Can I choose the page size?",
      a: "Yes. Keep each page the size of its picture, or put every picture on A4 or Letter, with a margin if you want one.",
    },
  ],
  "bmp-to-pdf": [
    {
      q: "Are my BMP files uploaded?",
      a: "No. The PDF is made in your browser.",
    },
    {
      q: "Will the PDF be smaller?",
      a: "Usually much smaller. A BMP is not compressed, and the PDF stores the same pixels compressed without loss.",
    },
    {
      q: "Is quality lost?",
      a: "No. Every pixel is stored exactly.",
    },
    {
      q: "Can I choose the page size?",
      a: "Yes. Keep each page the size of its picture, or put every picture on A4 or Letter, with a margin if you want one.",
    },
  ],
  "pdf-to-webp": [
    {
      q: "Is my PDF uploaded?",
      a: "No. Each page is drawn and saved in your browser.",
    },
    {
      q: "Why choose WebP?",
      a: "The files are usually smaller than JPG at the same quality. Choose JPG if you need to send them to older apps.",
    },
    {
      q: "Can I pick only some pages?",
      a: "Yes. Type them like 1-3, 7. Leave the box empty for every page.",
    },
    {
      q: "Why did it fail in my browser?",
      a: "Some browsers, such as Safari, cannot write WebP. Chrome, Edge and Firefox can. PDF to JPG works everywhere.",
    },
  ],
  "text-to-pdf": [
    {
      q: "Is my text file uploaded?",
      a: "No. The PDF is made in your browser.",
    },
    {
      q: "Are my line breaks and spaces kept?",
      a: "Yes. Lines, blank lines and spaces stay as they are, and long lines wrap at the edge of the page.",
    },
    {
      q: "Does it work with Hindi?",
      a: "Yes. Hindi and other Indian scripts are drawn with a fitting font. Copying that text out of a PDF can still mix up some joined letters.",
    },
  ],
  "file-compare": [
    {
      q: "Do the filenames have to match?",
      a: "No. The comparison checks file sizes first, then reads equal-sized files byte by byte until it finds a difference.",
    },
    {
      q: "Can two documents look the same and still differ?",
      a: "Yes. A change in embedded metadata or compression can change the bytes without changing the appearance.",
    },
  ],
  "duplicate-files": [
    {
      q: "How are duplicates identified?",
      a: "Files with the same size and SHA-256 checksum appear together, even if their names differ. Edited or resized photos usually have different checksums.",
    },
    {
      q: "Will it delete extra copies?",
      a: "No. You get a list to review. The space shown counts every copy after the first in each group.",
    },
  ],
  "create-zip": [
    {
      q: "Are my files uploaded to make the ZIP?",
      a: "No. The ZIP is built in your browser.",
    },
    {
      q: "How big can it be?",
      a: "There is no fixed limit, but the files have to fit in your device's memory. A phone copes with less than a laptop.",
    },
    {
      q: "Can I put a password on the ZIP?",
      a: "Not here. Use Encrypt a File on the ZIP to lock it with AES-256.",
    },
  ],
  "extract-zip": [
    {
      q: "Is my ZIP uploaded?",
      a: "No. It is opened in your browser.",
    },
    {
      q: "Can it open ZIPs with a password?",
      a: "Yes. Type the password in Password before you open it. Both the old ZIP lock and AES-256 work, and the password never leaves the tab.",
    },
    {
      q: "Are folders kept?",
      a: "Folder names stay in each file's path, so they come back when you download all the files as one ZIP.",
    },
  ],
  "extract-rar": [
    {
      q: "Is my archive uploaded?",
      a: "No. It is opened in your browser with libarchive, the same open-source library many file managers use. Locked archives are opened with 7-Zip, also in your browser.",
    },
    {
      q: "Which formats does it open?",
      a: "RAR (including RAR 5), 7z, TAR, TGZ, GZ, BZ2, XZ, CAB and ISO.",
    },
    {
      q: "Can it open archives with a password?",
      a: "Yes. Type the password in Password, then open the archive. RAR, RAR 5 and 7z work, also when the file names are hidden. The password never leaves the tab.",
    },
    {
      q: "Can it open split archives like part1.rar?",
      a: "No. Join the parts into one file first, or open the first part if it holds the whole archive.",
    },
  ],
  "encrypt-file": [
    {
      q: "Is my file or password uploaded?",
      a: "No. The file is locked in your browser, and neither it nor the password is sent anywhere.",
    },
    {
      q: "How do I open it again?",
      a: "Use Decrypt a File on this site with the same password. The .enc format is our own, so other apps cannot open it.",
    },
    {
      q: "What if I forget the password?",
      a: "The file cannot be opened. There is no reset and no copy, so keep the password somewhere safe.",
    },
    {
      q: "How is it locked?",
      a: "With AES-256-GCM. The key is made from your password with 600,000 rounds of PBKDF2-SHA-256, which slows down guessing. The file name is locked inside too.",
    },
  ],
  "excel-to-csv": [
    {
      q: "Is my spreadsheet uploaded?",
      a: "No. It is read and converted in your browser.",
    },
    {
      q: "What happens to a workbook with several sheets?",
      a: "Each visible sheet becomes its own CSV, named after the sheet. Hidden and empty sheets are left out.",
    },
    {
      q: "Are dates and amounts kept as I see them?",
      a: "Yes. Each cell is written the way Excel shows it, like Excel's own Save as CSV UTF-8, so 21-01-2025 or ₹1,200.00 stay that way.",
    },
    {
      q: "Do formulas come across?",
      a: "Their last saved results do. CSV holds values only, so the formulas themselves are not kept.",
    },
  ],
  "excel-to-json": [
    {
      q: "Is my spreadsheet uploaded?",
      a: "No. It is read and converted in your browser.",
    },
    {
      q: "How is the JSON shaped?",
      a: "The first row names the fields and every row below becomes one object. One sheet gives a list; several give an object with one list per sheet name.",
    },
    {
      q: "Are numbers and dates real JSON values?",
      a: "Yes. A number cell gives a number like 1200.5, not the shown \"1,200.50\"; a date gives 2025-01-21; a text cell stays text, so an ID typed as 00123 keeps its zeros.",
    },
  ],
  "image-to-base64": [
    {
      q: "Is my image uploaded?",
      a: "No. It is turned into text in your browser.",
    },
    {
      q: "When should I use a data URI?",
      a: "For small icons and logos in CSS, HTML or email, where saving a separate request helps. Base64 is about a third bigger than the file, so large photos are better linked normally.",
    },
    {
      q: "Which formats work?",
      a: "PNG, JPG, GIF, WebP, AVIF, BMP, SVG and ICO. HEIC is left out because browsers cannot show it from a data URI; convert it with HEIC to JPG first.",
    },
  ],
  "csv-to-excel": [
    {
      q: "How does the workbook store my data?",
      a: "Plain numbers become numeric cells. Leading zeros, formatted decimals and formulas stay as text.",
    },
    {
      q: "How large can a workbook be?",
      a: "CSV files support up to 100,000 data rows, 500 columns and 500,000 cells including headers. Excel limits each cell to 32,767 characters.",
    },
  ],
  "json-to-excel": [
    {
      q: "How does the workbook store my data?",
      a: "Nested fields become columns such as address.city. Arrays inside records stay together as JSON text.",
    },
    {
      q: "How large can a workbook be?",
      a: "Each file can contain up to 500,000 cells across 16,384 columns. Excel limits each cell to 32,767 characters.",
    },
  ],
  "merge-csv": [
    {
      q: "Are my files uploaded?",
      a: "No. They are combined in your browser and never leave your device.",
    },
    {
      q: "What if the files have their columns in a different order?",
      a: "Columns are matched by their header name, so they line up anyway. A column only some files have is kept, with blank cells for the others.",
    },
    {
      q: "Is the header row repeated?",
      a: "No. The merged file has one header row on top, then the rows of every file in list order.",
    },
    {
      q: "Will it open in Excel?",
      a: "Yes. It is saved as UTF-8 with the marker Excel looks for, so names like José or Zoë show correctly. Semicolon and tab separated files can be mixed in too.",
    },
  ],
  "split-csv": [
    {
      q: "Is my CSV uploaded?",
      a: "No. It is split in your browser, so customer lists and exports stay on your device.",
    },
    {
      q: "Does every file get the header?",
      a: "Yes. The first row is put on top of every part and is not counted in the rows per file.",
    },
    {
      q: "Will quoted cells or special characters break?",
      a: "No. Rows are cut from the file exactly as written, so commas, line breaks inside quotes, accents and Excel's UTF-8 mark all stay the same.",
    },
    {
      q: "How big can the file be?",
      a: "Hundreds of megabytes work on a laptop. Up to 1,000 parts are made at a time, and Download all gives them as one ZIP.",
    },
  ],
  "xml-to-json": [
    {
      q: "How do attributes and repeated tags come out?",
      a: "An attribute like id=\"7\" becomes \"@id\": \"7\". A tag that repeats becomes a list, and text beside attributes or other tags goes under \"#text\". This is the layout most code and converters expect.",
    },
    {
      q: "Why are numbers in quotes?",
      a: "XML has no numbers, only text, so 007 stays \"007\" and a long ID keeps every digit. Turn them into numbers in your own code where you need to.",
    },
    {
      q: "What is left out?",
      a: "Comments and processing instructions. CDATA is read as plain text, and namespace prefixes such as soap: are kept in the names.",
    },
    {
      q: "Is my file uploaded?",
      a: "No. It is converted in your browser, so API responses and exports never leave your device.",
    },
  ],
  "json-to-xml": [
    {
      q: "How do I make an attribute?",
      a: "Start the key with @: {\"book\": {\"@id\": \"7\", \"title\": \"Dune\"}} gives <book id=\"7\"><title>Dune</title></book>. A \"#text\" key gives the tag's own text.",
    },
    {
      q: "What happens to lists and keys with spaces?",
      a: "A list repeats its tag once per item. Keys that cannot be tag names, such as \"first name\" or \"2nd\", become first_name and _2nd, and the result lists every key that was changed.",
    },
    {
      q: "What is the root element?",
      a: "If the JSON has one top-level key, that key is the root. Otherwise everything goes inside <root>, and a top-level list becomes <item> tags.",
    },
    {
      q: "Is my file uploaded?",
      a: "No. It is converted in your browser. Nothing is sent anywhere.",
    },
  ],
  "yaml-to-json": [
    {
      q: "Is my file uploaded?",
      a: "No. It is converted in your browser, so secrets in a config never leave your device.",
    },
    {
      q: "Are anchors and merge keys handled?",
      a: "Yes. &anchors, *aliases and <<: merge keys are filled in, so the JSON holds the full values.",
    },
    {
      q: "What about files with several documents?",
      a: "Documents split by --- become one JSON list, in order.",
    },
    {
      q: "Do dates and versions change?",
      a: "No. 2024-01-01 stays the text 2024-01-01. A version written as 1.10 is a number in YAML, so it becomes 1.1: put it in quotes in the YAML to keep it as text.",
    },
  ],
  "json-to-yaml": [
    {
      q: "Is my file uploaded?",
      a: "No. It is converted in your browser.",
    },
    {
      q: "Why are some words in quotes?",
      a: "Older YAML readers turn yes, no, on, off and dates into true, false or a date. Quoting them keeps them as the text your JSON had, in every reader.",
    },
    {
      q: "Are long lines folded?",
      a: "No. Every value stays on one line, so nothing changes when it is read back.",
    },
  ],
  "srt-to-vtt": [
    {
      q: "Are my subtitles uploaded?",
      a: "No. The file is converted in your browser.",
    },
    {
      q: "Are the times changed?",
      a: "No. Every start and end is kept to the millisecond. Only the comma before the milliseconds becomes a dot, as VTT needs.",
    },
    {
      q: "Does italic or bold text survive?",
      a: "Yes. <i>, <b> and <u> work in both formats and are kept as they are.",
    },
  ],
  "vtt-to-srt": [
    {
      q: "Are my subtitles uploaded?",
      a: "No. The file is converted in your browser.",
    },
    {
      q: "What happens to VTT styling and positions?",
      a: "SRT has no place for them, so positions, colour classes and STYLE blocks are left out. Speaker tags become a name before the line, like Asha: Hello.",
    },
    {
      q: "Can it read VTT times without hours?",
      a: "Yes. Short times like 01:05.500 are read and written out in full as 00:01:05,500.",
    },
  ],
  "csv-to-json": [
    {
      q: "Is my file uploaded?",
      a: "No. The CSV is read and converted in your browser.",
    },
    {
      q: "Will zip codes and IDs lose their leading zeros?",
      a: "No. A cell becomes a JSON number only when it reads back exactly the same, so 00123, 12.50 and very long IDs stay text. Plain numbers like 42 and true or false become numbers and booleans.",
    },
    {
      q: "My file uses semicolons or tabs. Does that work?",
      a: "Yes. Commas, semicolons, tabs and pipes are detected from the first lines. Quoted cells with commas or line breaks inside are kept whole.",
    },
    {
      q: "What if a header is blank or repeated?",
      a: "A blank header is named after its column, like column 3, and a repeated one gets _2, _3 at the end, so no value is lost.",
    },
  ],
  "json-to-csv": [
    {
      q: "Is my file uploaded?",
      a: "No. The JSON is read and converted in your browser.",
    },
    {
      q: "What shapes of JSON work?",
      a: "A list of objects, an API response with one list inside it such as {\"data\": [...]}, a single object, or JSON Lines with one object per line.",
    },
    {
      q: "What happens to nested fields?",
      a: "Nested objects become columns named with dots, like address.city. Lists are kept as JSON text in one cell so nothing is lost.",
    },
    {
      q: "Why do accents look wrong in Excel with other converters?",
      a: "Excel guesses the wrong encoding unless the file says it is UTF-8. This CSV starts with that marker, so names like José or Zoë open correctly.",
    },
  ],
  "image-to-svg": [
    {
      q: "Is my image uploaded?",
      a: "No. It is traced in your browser and never leaves your device.",
    },
    {
      q: "Which pictures trace best?",
      a: "Logos, icons, signatures and drawings with clear edges and few colours. Photos come out like posters, because every shape gets one flat colour.",
    },
    {
      q: "What does Black and white do?",
      a: "It keeps only the dark parts as black shapes on a see-through background, ready for a cutting machine, a stamp or a laser.",
    },
    {
      q: "How big can the picture be?",
      a: "Any size. It is traced at up to 1000 pixels on the long side, and the SVG keeps the picture's original size.",
    },
  ],
  "image-palette": [
    {
      q: "Is my image uploaded?",
      a: "No. The colours are picked in your browser.",
    },
    {
      q: "How are the colours chosen?",
      a: "By median cut: the picture's colours are split again and again where they differ most, and each group gives its average. Each colour shows how much of the picture it covers.",
    },
    {
      q: "What do I get?",
      a: "Hex and RGB codes to copy, ready-made CSS variables, and a PNG of the swatches with their codes on them.",
    },
    {
      q: "Does a transparent background count?",
      a: "No. See-through pixels are left out, so a logo on a transparent PNG gives the logo's own colours.",
    },
  ],
  "read-barcode": [
    {
      q: "Is my photo uploaded?",
      a: "No. The barcode engine runs in your browser, from this site, so the picture never leaves your device.",
    },
    {
      q: "Which barcodes can it read?",
      a: "EAN-13, EAN-8, UPC-A, UPC-E, ISBN, Code 128, Code 39, Code 93, Codabar, ITF, GS1 DataBar, and the 2D codes Data Matrix, PDF417, Aztec, MaxiCode and QR.",
    },
    {
      q: "Can it read several barcodes in one photo?",
      a: "Yes. Every code it finds is listed, numbered, up to 32 in one picture.",
    },
    {
      q: "It found nothing. What helps?",
      a: "A sharp, well lit photo with the bars straight across and the whole code in view, including the quiet white space at each end. Crop away the rest if the code is small.",
    },
  ],
  "read-qr-code": [
    {
      q: "Is my photo uploaded?",
      a: "No. The code is read in your browser, so a Wi-Fi password or payment code in the picture stays on your device.",
    },
    {
      q: "Does it open the link?",
      a: "No. It shows the address and the site it goes to, so you can check it first. Fake QR stickers over real ones are a common trick.",
    },
    {
      q: "It says no QR code was found. What now?",
      a: "Crop the photo so the code fills more of it, and make sure the whole square with its white border is in the picture and in focus.",
    },
    {
      q: "Can it read barcodes too?",
      a: "This tool reads QR codes only, including light codes on a dark background. For product barcodes, ISBNs, Data Matrix and more, use Barcode Reader.",
    },
  ],
  "file-checksum": [
    {
      q: "Is my file uploaded?",
      a: "No. The file is read in slices inside your browser, so even a disk image of several GB never leaves your device.",
    },
    {
      q: "Which checksum should I compare?",
      a: "Whichever the download page shows. SHA-256 is the most common today. Paste it in the box and the result says MATCH or NO MATCH; you do not need to say which kind it is.",
    },
    {
      q: "What does NO MATCH mean?",
      a: "The file is not the one the page describes. The download may have broken off, been changed, or be a different version. Download it again from the official page.",
    },
    {
      q: "Are MD5 and SHA-1 safe?",
      a: "They are fine for spotting a broken download, but someone can craft two different files with the same MD5 or SHA-1. Use SHA-256 when the page offers it.",
    },
  ],
  "decrypt-file": [
    {
      q: "Is my file or password uploaded?",
      a: "No. The file is opened in your browser.",
    },
    {
      q: "Which files can it open?",
      a: "Only .enc files made with Encrypt a File here. Other tools use the same ending for different formats.",
    },
    {
      q: "It says the password is wrong. What now?",
      a: "Check capitals and spaces. The same message appears if the file was damaged or changed, because the lock also checks that every byte is intact.",
    },
  ],
  "trim-video": [
    {
      q: "Is my video uploaded?",
      a: "No. The work is done in your browser, on your own device, and there is no watermark.",
    },
    {
      q: "What is the difference between exact and fast?",
      a: "Exact starts and ends where you marked, and saves the picture again at high quality. Fast copies the video as it is, with no quality loss, but may start a few seconds early.",
    },
    {
      q: "Which videos work?",
      a: "MP4, MOV, WebM and MKV. Your browser must be able to open the video type, and Chrome, Edge and Safari open the most.",
    },
    {
      q: "How long does it take?",
      a: "Usually less time than the clip lasts. The fast cut takes a moment.",
    },
  ],
  "compress-video": [
    {
      q: "Is my video uploaded?",
      a: "No. The work is done in your browser, on your own device, and there is no watermark.",
    },
    {
      q: "How much smaller will it get?",
      a: "Balanced aims for about half the size and Smallest for about a quarter. A video that is already tightly packed shrinks less.",
    },
    {
      q: "How do I make it even smaller?",
      a: "Limit the size to 720p or 480p. That helps more than anything else.",
    },
    {
      q: "Why is the result an MP4?",
      a: "MP4 with H.264 plays on almost every phone, computer and website.",
    },
  ],
  "convert-video": [
    {
      q: "Is my video uploaded?",
      a: "No. The work is done in your browser, on your own device, and there is no watermark.",
    },
    {
      q: "Will I lose quality?",
      a: "Not when the video already fits the new format, as with many MOV files. It is repacked without being changed. Otherwise it is saved again at good quality.",
    },
    {
      q: "Which formats can I open?",
      a: "MP4, MOV, WebM and MKV. AVI and WMV are not supported.",
    },
    {
      q: "Should I pick MP4 or WebM?",
      a: "MP4 plays everywhere. WebM is mainly for websites.",
    },
  ],
  "mute-video": [
    {
      q: "Is my video uploaded?",
      a: "No. The work is done in your browser, on your own device, and there is no watermark.",
    },
    {
      q: "Does the picture change?",
      a: "No. The picture is copied exactly, and only the sound is left out.",
    },
    {
      q: "What format do I get?",
      a: "The same kind of file you added.",
    },
  ],
  "crop-video": [
    {
      q: "Is my video uploaded?",
      a: "No. The work is done in your browser, on your own device, and there is no watermark.",
    },
    {
      q: "Which shape do Reels and Shorts use?",
      a: "9:16. Use 1:1 or 4:5 for posts and 16:9 for YouTube.",
    },
    {
      q: "Can I choose which part stays?",
      a: "Yes. Slide the frame across or up and down while you watch the video.",
    },
    {
      q: "Does the sound stay?",
      a: "Yes.",
    },
  ],
  "resize-video": [
    {
      q: "Is my video uploaded?",
      a: "No. The work is done in your browser, on your own device, and there is no watermark.",
    },
    {
      q: "What does 720p mean?",
      a: "The short side of the video becomes 720 pixels. It works the same for wide and upright videos.",
    },
    {
      q: "Can I make a video bigger?",
      a: "No. That would only make the file larger, not sharper.",
    },
  ],
  "rotate-video": [
    {
      q: "Is my video uploaded?",
      a: "No. The work is done in your browser, on your own device, and there is no watermark.",
    },
    {
      q: "Will I lose quality?",
      a: "Not when you turn an MP4 or MOV. The video is told which way is up and the picture is copied as it is. Mirroring, or turning a WebM, saves the picture again.",
    },
    {
      q: "Will it stay turned in every app?",
      a: "Almost all players follow the turn. A few old programs ignore it.",
    },
  ],
  "change-video-speed": [
    {
      q: "Can I speed up just one part?",
      a: "Yes. Set a start and an end, or press Start here and End here while it plays. Only that part is kept, at the new speed.",
    },
    {
      q: "Is my video uploaded?",
      a: "No. The work is done in your browser, on your own device, and there is no watermark.",
    },
    {
      q: "Will voices sound squeaky?",
      a: "No. The speed changes but the pitch stays the same.",
    },
    {
      q: "What speeds can I use?",
      a: "From 0.25 to 4 times the normal speed.",
    },
    {
      q: "Why is slow motion not smooth?",
      a: "The video has only the pictures that were filmed, so they are each shown for longer.",
    },
  ],
  "add-audio-to-video": [
    {
      q: "Does the video lose quality?",
      a: "No. Its pictures are copied exactly as they are, without being made again, so it also finishes in seconds. Only the sound is new.",
    },
    {
      q: "Can I keep the video's own sound?",
      a: "Yes. Pick Keep it, music underneath. The video's sound stays at full level and the music plays about 9 dB quieter, so speech can still be heard.",
    },
    {
      q: "What if the song is shorter or longer than the video?",
      a: "A shorter song starts again until the video ends, unless you turn looping off. A longer song is cut where the video ends and fades out over the last two seconds.",
    },
    {
      q: "Which files work?",
      a: "Videos in MP4, MOV, WebM or MKV, and sound from MP3, M4A, WAV, OGG, FLAC or another video. The result is an MP4, or a WebM when the video's own type only fits there.",
    },
    {
      q: "Are my files uploaded?",
      a: "No. The video and the song are read and joined in this browser tab. Nothing is sent anywhere.",
    },
  ],
  "watermark-video": [
    {
      q: "Can the watermark be removed afterwards?",
      a: "Not easily. The text is drawn into every frame, not laid on top as a separate layer, so it shows in every app and player. Keep your original video if you may want a clean copy.",
    },
    {
      q: "Does it look the same as Watermark Images?",
      a: "Yes. Size is a share of the video's shorter side, so a phone video and a wide one get the same look, and a corner stamp is kept inside the picture however long the text is.",
    },
    {
      q: "Does the video lose quality?",
      a: "The picture is saved again at high quality to hold the stamp. The sound is kept as it is when it fits in MP4, and phone videos filmed upright stay upright.",
    },
    {
      q: "Are my videos uploaded?",
      a: "No. They are stamped in this browser tab. Nothing is sent anywhere.",
    },
  ],
  "add-subtitles-to-video": [
    {
      q: "Will the subtitles show on Instagram, WhatsApp and TikTok?",
      a: "Yes. The words are drawn into the picture itself, so every app and player shows them. That also means they cannot be turned off or edited later, so keep your subtitle file.",
    },
    {
      q: "Which subtitle files work?",
      a: "SRT and WebVTT (.vtt), in UTF-8, UTF-16 or the older Windows encoding. Italics, colours and other styling are shown as plain text; lines that are too wide are wrapped.",
    },
    {
      q: "Does the video lose quality?",
      a: "The picture has to be saved again to hold the words, at high quality. The sound is kept as it is when it fits in MP4. Phone videos filmed upright stay upright.",
    },
    {
      q: "Are my video and subtitles uploaded?",
      a: "No. Both are read and the new video is made in this browser tab. Nothing is sent anywhere.",
    },
  ],
  "resize-gif": [
    {
      q: "Does the GIF keep moving after resizing?",
      a: "Yes. Every frame is resized the same way and keeps its own timing. The GIF loops as many times as before, and see-through parts stay see-through.",
    },
    {
      q: "Will a larger GIF look blurry?",
      a: "No. Making a GIF larger copies each pixel into a bigger block, so pixel art and text keep hard edges. Making it smaller averages pixels, so it looks smooth.",
    },
    {
      q: "Can I set an exact size?",
      a: "Pick Exact width and type the width in pixels. The height follows, so the picture is not stretched.",
    },
    {
      q: "Are my GIFs uploaded?",
      a: "No. They are read and written in this browser tab. Nothing is sent anywhere.",
    },
  ],
  "gif-speed": [
    {
      q: "How much faster or slower can a GIF go?",
      a: "From a quarter of its speed to four times as fast. Every frame's time is divided or multiplied, and the GIF still loops.",
    },
    {
      q: "Why does a very fast GIF have fewer frames?",
      a: "Browsers play any frame shorter than 20 milliseconds at a tenth of a second, which would make it slower, not faster. Frames that would be that short are merged, so the GIF really plays at the speed you picked.",
    },
    {
      q: "Does the total time come out right?",
      a: "Yes. GIF stores time in steps of 10 milliseconds; the rounding is carried from frame to frame, so a long GIF does not drift.",
    },
    {
      q: "Are my GIFs uploaded?",
      a: "No. Everything happens in this browser tab. Nothing is sent anywhere.",
    },
  ],
  "reverse-gif": [
    {
      q: "What is a boomerang GIF?",
      a: "It plays forwards and then backwards, so the loop has no jump back to the start. The first and last frames are shown once at each turn, not twice.",
    },
    {
      q: "Is the timing kept?",
      a: "Yes. Each frame keeps how long it shows, and the GIF loops as many times as before. See-through parts stay see-through.",
    },
    {
      q: "Is there a size limit?",
      a: "Reversing holds every frame at once, so very long or very large GIFs can be refused on phones. Make it smaller with Resize GIF first.",
    },
    {
      q: "Are my GIFs uploaded?",
      a: "No. Everything happens in this browser tab. Nothing is sent anywhere.",
    },
  ],
  "crop-gif": [
    {
      q: "Does the GIF keep moving?",
      a: "Yes. Every frame is cut to the same box and keeps its own timing. The GIF loops as many times as before, and see-through parts stay see-through.",
    },
    {
      q: "Does cropping make the GIF blurry?",
      a: "No. The pixels inside the box are kept as they are, and nothing is stretched. To change the size as well, use Resize GIF afterwards.",
    },
    {
      q: "How do I set the box exactly?",
      a: "The size you will get is shown above the picture. Click the box or its round corner, then press the arrow keys to move or resize it by 1%. Hold Shift for 10%.",
    },
    {
      q: "Can I crop several GIFs at once?",
      a: "Yes. The preview shows the first one, and the same area is kept in the others, whatever their size.",
    },
    {
      q: "Are my GIFs uploaded?",
      a: "No. They are cropped in this browser tab. Nothing is sent anywhere.",
    },
  ],
  "rotate-gif": [
    {
      q: "Does the GIF keep moving?",
      a: "Yes. Every frame is turned the same way and keeps its own timing. The GIF loops as many times as before, and see-through parts stay see-through.",
    },
    {
      q: "Is the picture blurred by turning it?",
      a: "No. Quarter and half turns and flips move whole pixels, so nothing is smoothed. A quarter turn swaps the width and height.",
    },
    {
      q: "What is the difference between Mirror and Upside down?",
      a: "Mirror swaps left and right, like a selfie camera. Upside down swaps top and bottom. If you also pick a turn, the flip happens first.",
    },
    {
      q: "Are my GIFs uploaded?",
      a: "No. They are turned in this browser tab. Nothing is sent anywhere.",
    },
  ],
  "split-gif": [
    {
      q: "Are the frames the full picture or only the changed parts?",
      a: "The full picture, exactly as it shows at that moment of the animation. Many GIFs store only what changed; those parts are put together for you.",
    },
    {
      q: "Why PNG and not JPG?",
      a: "PNG keeps every pixel and see-through parts. Turn them into JPG afterwards with PNG to JPG if you need smaller files.",
    },
    {
      q: "Can I get them all at once?",
      a: "Yes. Download all saves one ZIP with the frames numbered in order. Each frame also notes when it shows and for how long.",
    },
    {
      q: "Are my GIFs uploaded?",
      a: "No. The GIF is split in this browser tab. Nothing is sent anywhere.",
    },
  ],
  "compress-gif": [
    {
      q: "Will my GIF still move?",
      a: "Yes. Every frame plays for as long as it did before, and the GIF loops the same number of times. Only Drop every other frame removes frames, and their time is added to the frames that stay.",
    },
    {
      q: "How does it make the GIF smaller?",
      a: "Each frame keeps only the part that changed since the frame before, and the rest is left see-through so the earlier picture shows. Frames that look the same become one longer frame. Medium and Strong also use fewer colours and ignore colour changes too small to notice.",
    },
    {
      q: "Which strength should I pick?",
      a: "Light keeps the picture exactly as it was when each frame has 255 colours or fewer, as most GIFs do. Medium looks the same to most eyes and is smaller. Strong is smallest but can show banding in smooth shading. For an upload limit, a smaller size or dropped frames cut the most.",
    },
    {
      q: "What if the GIF does not get smaller?",
      a: "You get the original back, with a note. Some GIFs are already packed tightly; try Strong, a smaller size or dropping frames.",
    },
    {
      q: "Are my GIFs uploaded?",
      a: "No. They are read and written in this browser tab, and nothing is sent anywhere.",
    },
  ],
  "audio-to-video": [
    {
      q: "Are my song and picture uploaded?",
      a: "No. The video is made in your browser and nothing leaves your device.",
    },
    {
      q: "Do I need a picture?",
      a: "No. Without one, the song's own cover art is used. If it has none, the title and artist are shown on a dark background.",
    },
    {
      q: "Which shape should I pick?",
      a: "Wide 16:9 for YouTube, Tall 9:16 for Reels, Shorts and WhatsApp Status, Square for Instagram posts. A picture of another shape sits on a blurred copy of itself, so there are no black bars.",
    },
    {
      q: "Does the sound lose quality?",
      a: "It is saved as AAC at a high bitrate, the sound format YouTube and phones expect. Firefox has no AAC encoder, so there it is saved as Opus, which also plays inside MP4.",
    },
  ],
  "gif-to-mp4": [
    {
      q: "Is my GIF uploaded?",
      a: "No. It is turned into a video in your browser and never leaves your device.",
    },
    {
      q: "Why make an MP4 from a GIF?",
      a: "An MP4 is often ten times smaller, shows millions of colours instead of 256, and WhatsApp, Instagram and X take it as a normal video.",
    },
    {
      q: "Does the MP4 loop?",
      a: "MP4 has no loop setting of its own. X, Instagram and WhatsApp loop short clips by themselves, and video players have a repeat button.",
    },
    {
      q: "What happens to see-through parts and tiny GIFs?",
      a: "See-through parts become white, since video has no transparency. Small GIFs are enlarged by whole steps, so their pixels stay sharp, and big ones are scaled down to 1920 pixels.",
    },
  ],
  "video-to-gif": [
    {
      q: "Is my video uploaded?",
      a: "No. The work is done in your browser, on your own device, and there is no watermark.",
    },
    {
      q: "How long can the GIF be?",
      a: "Up to 30 seconds. Under 6 seconds is best, because GIF files grow fast.",
    },
    {
      q: "How do I make the file smaller?",
      a: "Use a smaller width, fewer pictures per second or a shorter clip.",
    },
    {
      q: "Why do colours look a little different?",
      a: "A GIF can hold 256 colours per frame, so videos lose some shades.",
    },
  ],
  "video-to-images": [
    {
      q: "Is my video uploaded?",
      a: "No. The work is done in your browser, on your own device, and there is no watermark.",
    },
    {
      q: "How big are the pictures?",
      a: "The same size as the video.",
    },
    {
      q: "How many can I save?",
      a: "Up to 200 at a time. You can download them together.",
    },
    {
      q: "JPG or PNG?",
      a: "JPG files are much smaller. PNG keeps every pixel exactly.",
    },
  ],
  "video-to-mp3": [
    {
      q: "Is my video uploaded?",
      a: "No. The work is done in your browser, on your own device, and there is no watermark.",
    },
    {
      q: "MP3, M4A or WAV?",
      a: "MP3 plays everywhere. M4A is usually copied straight from the video with no quality loss. WAV is big and meant for editing.",
    },
    {
      q: "Which quality should I pick?",
      a: "192 kbps suits almost everything. 96 is fine for speech.",
    },
    {
      q: "Does the location in my video end up in the sound file?",
      a: "No. Only song details such as the title and artist are copied.",
    },
  ],
  "convert-audio": [
    {
      q: "Are my files uploaded?",
      a: "No. The work is done in your browser, on your own device, and there is no watermark.",
    },
    {
      q: "Can I convert WhatsApp voice notes?",
      a: "Yes. WhatsApp saves them as OPUS or OGG files, and both open here.",
    },
    {
      q: "Which quality should I pick?",
      a: "192 kbps suits almost everything. Use 320 for music you care about and 96 for speech.",
    },
    {
      q: "Does converting to WAV make it sound better?",
      a: "No. It keeps what is there and makes the file bigger. Use it when an editor asks for WAV.",
    },
  ],
  "trim-audio": [
    {
      q: "Is my file uploaded?",
      a: "No. The work is done in your browser, on your own device, and there is no watermark.",
    },
    {
      q: "How do I mark the start and end?",
      a: "Play the sound, pause, and press Start here or End here. You can also type the times.",
    },
    {
      q: "What does a fade do?",
      a: "It brings the sound in or out smoothly, so a cut does not click.",
    },
    {
      q: "Can I trim the sound of a video?",
      a: "Yes. Add the video and you get its sound as a separate file.",
    },
  ],
  "merge-video": [
    {
      q: "Are my videos uploaded?",
      a: "No. They are joined in your browser with its own video encoder. There is no watermark.",
    },
    {
      q: "Can I join clips of different sizes or formats?",
      a: "Yes. The merged video takes the first clip's shape, so an upright phone video stays upright. Other clips fit inside it with black bars.",
    },
    {
      q: "Why is it slower than trimming?",
      a: "Every clip is encoded again so mixed clips play smoothly as one. A minute of 1080p usually takes under a minute on a recent laptop.",
    },
    {
      q: "What size is the result?",
      a: "Up to 1080p. A 4K first clip is brought down to 1080p to keep the file and the wait reasonable.",
    },
  ],
  "join-audio": [
    {
      q: "Are my files uploaded?",
      a: "No. The work is done in your browser, on your own device, and there is no watermark.",
    },
    {
      q: "Can I mix file types?",
      a: "Yes. MP3, M4A, WAV and others can go into one file.",
    },
    {
      q: "Can I add a pause between them?",
      a: "Yes, up to 10 seconds.",
    },
    {
      q: "Why do some parts sound quieter?",
      a: "Each sound keeps its own level. Run them through Change Audio Volume first to make them even.",
    },
  ],
  "change-audio-volume": [
    {
      q: "Is my file uploaded?",
      a: "No. The work is done in your browser, on your own device, and there is no watermark.",
    },
    {
      q: "What does Full level do?",
      a: "It finds the loudest moment and raises the whole sound until that moment is just below the limit. Nothing is distorted.",
    },
    {
      q: "Why does it not sound much louder?",
      a: "One loud noise, such as a clap, can already be at the limit. Trim it out, or set the volume by hand.",
    },
    {
      q: "What is a decibel?",
      a: "A step in loudness. Plus 6 is clearly louder and minus 6 clearly quieter.",
    },
  ],
  "change-audio-speed": [
    {
      q: "Is my file uploaded?",
      a: "No. The work is done in your browser, on your own device, and there is no watermark.",
    },
    {
      q: "Will voices sound squeaky?",
      a: "Not with Keep the pitch on. Turn it off if you want the tape effect.",
    },
    {
      q: "What speeds can I use?",
      a: "From 0.5 to 3 times the normal speed. Speech stays clear up to about 2.",
    },
  ],
  "remove-silence": [
    {
      q: "Is my file uploaded?",
      a: "No. The work is done in your browser, on your own device, and there is no watermark.",
    },
    {
      q: "Will words be cut off?",
      a: "A short breath of quiet is left around every pause. If soft words go missing, choose a lower noise level.",
    },
    {
      q: "Why were no pauses removed?",
      a: "The background may be noisy. Choose a higher noise level and try again.",
    },
    {
      q: "Can I use a video?",
      a: "Yes, but you get only its sound.",
    },
  ],
  "reverse-audio": [
    {
      q: "Is my file uploaded?",
      a: "No. The work is done in your browser, on your own device, and there is no watermark.",
    },
    {
      q: "Can I undo it?",
      a: "Yes. Reverse the result again. Use WAV if you want it exactly as it was.",
    },
    {
      q: "Can I reverse a video?",
      a: "You get its sound backwards, not the picture.",
    },
  ],
};

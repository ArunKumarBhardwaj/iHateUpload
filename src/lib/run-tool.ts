import { processMarkup } from "@/lib/markup/process";
import type { FileItem, ResultItem } from "@/lib/job";
import type { ToolOptions } from "@/lib/tool-options";
import type { ToolId } from "@/lib/tools";
import {
  processAnnotatePdf,
  processEditMetadata,
  processAskPdf,
  processCropPdf,
  processScanToPdf,
  processFlattenPdf,
  processOcrPdf,
  processComparePdfs,
  processDeleteBlank,
  processExtractImages,
  processExtractText,
  processHeaderFooter,
  processInsertBlank,
  processInvertPdf,
  processNup,
  processPageSize,
  processRedactPdf,
  processReversePages,
  processSignPdf,
  processFillForm,
  processRepairPdf,
  processAlternateMix,
  processPdfToZip,
  processEditPdf,
  processStripMetadata,
  processWordToPdf,
} from "@/lib/extra-processors";
import {
  processCompressImage,
  processCompressPdf,
  processExtractPages,
  processHeicToJpg,
  processCompressToSize,
  processCropImage,
  processJpgToPng,
  processJpgToWebp,
  processMergePdf,
  processOrganizePdf,
  processPdfToJpg,
  processPdfToPng,
  processPdfToWebp,
  processPngToJpg,
  processProtectPdf,
  processResizeImage,
  processRotateImage,
  processRotatePdf,
  processSplitPdf,
  processUnlockPdf,
  processWebpToJpg,
} from "@/lib/processors";

/** Runs one tool on some files. The workbench and the workflow builder both call this. */
export async function runTool(
  id: ToolId,
  files: FileItem[],
  onProgress: (ratio: number) => void,
  options: ToolOptions,
): Promise<ResultItem[]> {
  switch (id) {
    case "heic-to-jpg":
      return processHeicToJpg(files, onProgress);
    case "compress-image":
      return processCompressImage(files, onProgress);
    case "resize-image":
      return processResizeImage(files, onProgress, options);
    case "webp-to-jpg":
      return processWebpToJpg(files, onProgress);
    case "png-to-jpg":
      return processPngToJpg(files, onProgress);
    case "jpg-to-png":
      return processJpgToPng(files, onProgress);
    case "jpg-to-webp":
      return processJpgToWebp(files, onProgress);
    case "crop-image":
      return processCropImage(files, onProgress, options);
    case "rotate-image":
      return processRotateImage(files, onProgress, options);
    case "compress-to-size":
      return processCompressToSize(files, onProgress, options);
    case "image-to-text":
    case "image-to-excel":
    case "signature-generator":
    case "passport-photo":
      throw new Error("Open this tool directly to use its interactive editor.");
    case "exam-photo":
      throw new Error("Exam Photo runs in its own studio, not as a step.");
    case "image-to-pdf":
    case "png-to-pdf":
    case "heic-to-pdf":
    case "tiff-to-pdf":
    case "svg-to-pdf":
    case "gif-to-pdf":
    case "bmp-to-pdf":
      return import("@/lib/image-pdf/process").then((m) => m.processPicturesToPdf(files, onProgress, options));
    case "pdf-to-tiff":
      return import("@/lib/tiff/process").then((m) => m.processPdfToTiff(files, onProgress, options));
    case "merge-pdf":
      return processMergePdf(files, onProgress);
    case "split-pdf":
      return processSplitPdf(files, onProgress, options);
    case "extract-pages":
      return processExtractPages(files, onProgress, options);
    case "pdf-to-jpg":
      return processPdfToJpg(files, onProgress, options);
    case "compress-pdf":
      return processCompressPdf(files, onProgress, options);
    case "protect-pdf":
      return processProtectPdf(files, onProgress, options);
    case "unlock-pdf":
      return processUnlockPdf(files, onProgress, options);
    case "rotate-pdf":
      return processRotatePdf(files, onProgress, options);
    case "organize-pdf":
      return processOrganizePdf(files, onProgress, options);
    case "sign-pdf":
      return processSignPdf(files, onProgress, options);
    case "annotate-pdf":
      return processMarkup(files, onProgress, options);
    case "receipt-generator":
    case "file-inspector":
    case "markdown-editor":
    case "gradient-generator":
    case "json-formatter":
    case "base64-converter":
    case "diff-checker":
    case "jwt-decoder":
    case "text-case-converter":
    case "background-remover":
    case "image-upscaler":
    case "barcode-generator":
    case "base64-to-image":
    case "pdf-studio":
    case "social-image-maker":
    case "collage-maker":
    case "word-counter":
    case "regex-tester":
    case "password-generator":
    case "resume-builder":
    case "invoice-generator":
    case "csv-studio":
    case "color-picker":
    case "qr-generator":
      throw new Error("Open this tool directly to use its editor.");
    case "create-pdf":
      throw new Error("Create PDF starts from a blank page, not a file.");
    case "fill-pdf-form":
      return processFillForm(files, onProgress, options);
    case "repair-pdf":
      return processRepairPdf(files, onProgress);
    case "edit-pdf":
      return processEditPdf(files, onProgress, options);
    case "crop-pdf":
      return processCropPdf(files, onProgress, options);
    case "redact-pdf":
      return processRedactPdf(files, onProgress, options);
    case "compare-pdfs":
      return processComparePdfs(files, onProgress, options);
    case "extract-text":
      return processExtractText(files, onProgress, options);
    case "extract-images":
      return processExtractImages(files, onProgress, options);
    case "header-footer":
      return processHeaderFooter(files, onProgress, options);
    case "reverse-pages":
      return processReversePages(files, onProgress);
    case "delete-blank":
      return processDeleteBlank(files, onProgress);
    case "insert-blank":
      return processInsertBlank(files, onProgress, options);
    case "invert-pdf":
      return processInvertPdf(files, onProgress, options);
    case "n-up":
      return processNup(files, onProgress, options);
    case "pdf-to-zip":
      return processPdfToZip(files, onProgress, options);
    case "alternate-mix":
      return processAlternateMix(files, onProgress, options);
    case "page-size":
      return processPageSize(files, onProgress, options);
    case "pdf-to-png":
      return processPdfToPng(files, onProgress, options);
    case "pdf-to-word":
      return import("@/lib/pdf-to-word/process").then((engine) =>
        engine.processPdfToWord(files, onProgress, options),
      );
    case "pdf-to-html":
      return import("@/lib/pdf-to-html/process").then((engine) =>
        engine.processPdfToHtml(files, onProgress, options),
      );
    case "pdf-to-pptx":
      return import("@/lib/pdf-to-pptx/process").then((engine) =>
        engine.processPdfToPptx(files, onProgress, options),
      );
    case "translate-pdf":
      return import("@/lib/translate/process").then((engine) =>
        engine.processTranslatePdf(files, onProgress, options),
      );
    case "summarize-pdf":
      return import("@/lib/summarize/process").then((engine) =>
        engine.processSummarizePdf(files, onProgress, options),
      );
    case "pdf-to-markdown":
      return import("@/lib/pdf-to-markdown/process").then((engine) =>
        engine.processPdfToMarkdown(files, onProgress, options),
      );
    case "pdf-to-epub":
      return import("@/lib/pdf-to-epub/process").then((engine) => engine.processPdfToEpub(files, onProgress, options));
    case "pdf-to-pdfa":
      return import("@/lib/pdfa/process").then((engine) =>
        engine.processPdfToPdfA(files, onProgress, options),
      );
    case "pdf-to-excel":
      return import("@/lib/pdf-to-excel/process").then((engine) =>
        engine.processPdfToExcel(files, onProgress, options),
      );
    case "watermark-pdf":
    case "page-numbers":
    case "bates-numbering":
      return processAnnotatePdf(files, onProgress, options);
    case "flatten-pdf":
      return processFlattenPdf(files, onProgress, options);
    case "ocr-pdf":
      return processOcrPdf(files, onProgress, options);
    case "word-to-pdf":
      return processWordToPdf(files, onProgress);
    case "excel-to-pdf":
      return import("@/lib/doc-render/process").then((m) => m.processDocToPdf(files, onProgress, options));
    case "pptx-to-pdf":
      return import("@/lib/doc-render/process").then((m) => m.processDocToPdf(files, onProgress, options));
    case "markdown-to-pdf":
      return import("@/lib/doc-render/process").then((m) => m.processDocToPdf(files, onProgress, options));
    case "csv-to-pdf":
      return import("@/lib/doc-render/process").then((m) => m.processDocToPdf(files, onProgress, options));
    case "html-to-pdf":
    case "epub-to-pdf":
      return import("@/lib/doc-render/process").then((m) => m.processDocToPdf(files, onProgress, options));
    case "scan-to-pdf":
      return processScanToPdf(files, onProgress, options);
    case "strip-metadata":
      return processStripMetadata(files, onProgress);
    case "edit-metadata":
      return processEditMetadata(files, onProgress, options);
    case "ask-pdf":
      return processAskPdf(files, onProgress, options);
    case "pdf-to-webp":
      return processPdfToWebp(files, onProgress, options);
    case "text-to-pdf":
      return import("@/lib/doc-render/process").then((m) => m.processDocToPdf(files, onProgress, options));
    case "remove-photo-metadata":
      return import("@/lib/image-tools/process").then((m) => m.processPhotoMetadata(files, onProgress));
    case "redact-image":
      return import("@/lib/image-tools/process").then((m) => m.processRedactImage(files, onProgress, options));
    case "watermark-image":
      return import("@/lib/image-tools/process").then((m) => m.processWatermarkImage(files, onProgress, options));
    case "join-images":
      return import("@/lib/image-tools/process").then((m) => m.processJoinImages(files, onProgress, options));
    case "split-image":
      return import("@/lib/image-tools/process").then((m) => m.processSplitImage(files, onProgress, options));
    case "remove-white-background":
      return import("@/lib/image-tools/process").then((m) => m.processCutout(files, onProgress, options));
    case "photo-editor":
      return import("@/lib/image-tools/process").then((m) => m.processPhotoEditor(files, onProgress, options));
    case "screenshot-studio":
      return import("@/lib/image-tools/process").then((m) => m.processScreenshot(files, onProgress, options));
    case "black-white-image":
      return import("@/lib/image-tools/process").then((m) => m.processBlackWhiteImage(files, onProgress, options));
    case "round-image":
      return import("@/lib/image-tools/process").then((m) => m.processRoundImage(files, onProgress, options));
    case "social-image":
      return import("@/lib/image-tools/process").then((m) => m.processSocialImage(files, onProgress, options));
    case "batch-image-studio":
      return import("@/lib/image-tools/process").then((m) => m.processBatchImages(files, onProgress, options));
    case "convert-image":
      return import("@/lib/image-tools/process").then((m) => m.processConvertImage(files, onProgress, options));
    case "webp-to-png":
      return import("@/lib/image-tools/process").then((m) => m.processConvertTo("png")(files, onProgress));
    case "png-to-webp":
      return import("@/lib/image-tools/process").then((m) => m.processConvertTo("webp")(files, onProgress));
    case "avif-to-jpg":
      return import("@/lib/image-tools/process").then((m) => m.processConvertTo("jpg")(files, onProgress));
    case "svg-to-png":
      return import("@/lib/image-tools/process").then((m) => m.processSvgToPng(files, onProgress, options));
    case "make-gif":
      return import("@/lib/image-tools/process").then((m) => m.processGif(files, onProgress, options));
    case "favicon-generator":
      return import("@/lib/image-tools/process").then((m) => m.processFavicon(files, onProgress));
    case "delete-pages":
      return import("@/lib/pdf-extra").then((m) => m.processDeletePages(files, onProgress, options));
    case "pdf-booklet":
      return import("@/lib/pdf-extra").then((m) => m.processBooklet(files, onProgress, options));
    case "pdf-margins":
      return import("@/lib/pdf-extra").then((m) => m.processMargins(files, onProgress, options));
    case "change-pdf-password":
      return import("@/lib/pdf-extra").then((m) => m.processChangePassword(files, onProgress, options));
    case "extract-attachments":
      return import("@/lib/pdf-extra").then((m) => m.processExtractAttachments(files, onProgress));
    case "pdf-privacy-check":
      return import("@/lib/privacy-check/process").then((m) => m.processPrivacyCheck(files, onProgress));
    case "pdf-info":
      return import("@/lib/pdf-extra").then((m) => m.processInspectPdf(files, onProgress));
    case "file-compare":
    case "duplicate-files":
      return import("@/lib/file-tools/check").then((m) => m.checkFiles(id, files, onProgress));
    case "create-zip":
      return import("@/lib/file-tools/process").then((m) => m.processCreateZip(files, onProgress, options));
    case "extract-rar":
      return import("@/lib/archive/process").then((m) => m.processExtractArchive(files, onProgress, options));
    case "extract-zip":
      return import("@/lib/file-tools/process").then((m) => m.processExtractZip(files, onProgress, options));
    case "merge-excel":
      return import("@/lib/data-convert/merge-excel").then(m => m.mergeExcel(files, onProgress));
    case "excel-to-csv":
      return import("@/lib/data-convert/process").then((m) => m.processExcelToCsv(files, onProgress));
    case "excel-to-json":
      return import("@/lib/data-convert/process").then((m) => m.processExcelToJson(files, onProgress));
    case "image-to-base64":
      return import("@/lib/base64-image/process").then((m) => m.processImageToBase64(files, onProgress));
    case "csv-to-excel":
    case "json-to-excel":
      return import("@/lib/data-convert/to-excel").then((m) => m.processToExcel(id, files, onProgress));
    case "split-csv":
      return import("@/lib/data-convert/process").then((m) => m.processSplitCsv(files, onProgress, options));
    case "merge-csv":
      return import("@/lib/data-convert/process").then((m) => m.processMergeCsv(files, onProgress, options));
    case "yaml-to-json":
      return import("@/lib/data-convert/process").then((m) => m.processYamlToJson(files, onProgress));
    case "json-to-yaml":
      return import("@/lib/data-convert/process").then((m) => m.processJsonToYaml(files, onProgress));
    case "xml-to-json":
      return import("@/lib/data-convert/process").then((m) => m.processXmlToJson(files, onProgress));
    case "json-to-xml":
      return import("@/lib/data-convert/process").then((m) => m.processJsonToXml(files, onProgress));
    case "srt-to-vtt":
      return import("@/lib/subtitles/process").then((m) => m.processSrtToVtt(files, onProgress));
    case "vtt-to-srt":
      return import("@/lib/subtitles/process").then((m) => m.processVttToSrt(files, onProgress));
    case "csv-to-json":
      return import("@/lib/data-convert/process").then((m) => m.processCsvToJson(files, onProgress));
    case "json-to-csv":
      return import("@/lib/data-convert/process").then((m) => m.processJsonToCsv(files, onProgress));
    case "image-to-svg":
      return import("@/lib/trace/process").then((m) => m.processImageToSvg(files, onProgress, options));
    case "image-palette":
      return import("@/lib/palette/process").then((m) => m.processPalette(files, onProgress, options));
    case "read-barcode":
      return import("@/lib/barcode/process").then((m) => m.processReadBarcode(files, onProgress));
    case "read-qr-code":
      return import("@/lib/qr/process").then((m) => m.processReadQr(files, onProgress));
    case "file-checksum":
      return import("@/lib/checksum/process").then((m) => m.processFileChecksum(files, onProgress, options));
    case "encrypt-file":
      return import("@/lib/file-tools/process").then((m) => m.processEncryptFile(files, onProgress, options));
    case "merge-video":
      return import("@/lib/media-tools/merge-video").then((m) => m.processMergeVideos(files, onProgress));
    case "mute-video":
      return import("@/lib/media-tools/process").then((m) => m.processMuteVideo(files, onProgress));
    case "audio-to-video":
      return import("@/lib/media-tools/audio-to-video").then((m) =>
        m.processAudioToVideo(files, onProgress, options.kind === "audio-video" ? options.shape : "picture"),
      );
    case "gif-to-mp4":
      return import("@/lib/gif/to-video").then((m) => m.processGifToMp4(files, onProgress));
    case "add-audio-to-video":
      return import("@/lib/media-tools/add-audio").then((m) =>
        m.processAddAudio(files, onProgress, options.kind === "add-audio" ? options : { keep: false, loop: true }),
      );
    case "watermark-video":
      if (options.kind !== "image-watermark") throw new Error("Watermark Video is missing its settings.");
      return import("@/lib/media-tools/watermark-video").then((m) => m.processWatermarkVideo(files, onProgress, options));
    case "add-subtitles-to-video":
      return import("@/lib/subtitles/burn-tool").then((m) =>
        m.processAddSubtitles(
          files,
          onProgress,
          options.kind === "burn-subtitles" ? options : { size: "medium", place: "bottom", look: "outline" },
        ),
      );
    case "resize-gif":
      return import("@/lib/gif/edit-tool").then((m) =>
        m.processResizeGif(files, onProgress, options.kind === "resize-gif" ? options : { percent: 50, width: 480 }),
      );
    case "gif-speed":
      return import("@/lib/gif/edit-tool").then((m) =>
        m.processGifSpeed(files, onProgress, options.kind === "gif-speed" ? options : { speed: 2 }),
      );
    case "reverse-gif":
      return import("@/lib/gif/edit-tool").then((m) =>
        m.processReverseGif(files, onProgress, options.kind === "reverse-gif" ? options : { boomerang: false }),
      );
    case "crop-gif":
      if (options.kind !== "image-crop") throw new Error("Crop GIF needs a crop box.");
      return import("@/lib/gif/edit-tool").then((m) => m.processCropGif(files, onProgress, options));
    case "rotate-gif":
      return import("@/lib/gif/edit-tool").then((m) =>
        m.processRotateGif(files, onProgress, options.kind === "rotate-gif" ? options : { degrees: 90, flip: "none" }),
      );
    case "split-gif":
      return import("@/lib/gif/edit-tool").then((m) => m.processSplitGif(files, onProgress));
    case "compress-gif":
      return import("@/lib/gif/compress-tool").then((m) =>
        m.processCompressGif(
          files,
          onProgress,
          options.kind === "compress-gif" ? options : { strength: "medium", scale: 100, dropFrames: false },
        ),
      );
    case "trim-video":
    case "compress-video":
    case "convert-video":
    case "crop-video":
    case "resize-video":
    case "rotate-video":
    case "change-video-speed":
    case "video-to-gif":
    case "video-to-images":
    case "video-to-mp3":
    case "convert-audio":
    case "trim-audio":
    case "join-audio":
    case "change-audio-volume":
    case "change-audio-speed":
    case "remove-silence":
    case "reverse-audio":
      return import("@/lib/media-tools/process").then((m) => m.processMedia(files, onProgress, options));
    case "decrypt-file":
      return import("@/lib/file-tools/process").then((m) => m.processDecryptFile(files, onProgress, options));
  }
}

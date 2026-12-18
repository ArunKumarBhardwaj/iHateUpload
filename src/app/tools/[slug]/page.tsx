import type { ComponentType } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { OfflineNeeds } from "@/components/offline-needs";
import { FaqSection } from "@/components/seo/faq-section";
import { JsonLd } from "@/components/seo/json-ld";
import { EditorUse, StarTool } from "@/components/star-tool";
import { ToolCardGrid } from "@/components/tool-card";
import { ToolIcon } from "@/components/tool-icon";
import { ResumeBuilder } from "@/components/resume-builder";
import { CreatePdfEditor } from "@/components/create-pdf-editor";
import { ExamPhotoStudio } from "@/components/exam-photo/exam-photo-studio";
import { PasswordGenerator } from "@/components/password-generator";
import { QrGenerator } from "@/components/qr-generator";
import { InvoiceGenerator, ReceiptGenerator } from "@/components/invoice-generator";
import { CsvStudio } from "@/components/csv-studio";
import { ColorPicker } from "@/components/color-picker";
import { MarkdownEditor } from "@/components/markdown-editor";
import { FileInspector } from "@/components/file-inspector";
import { GradientGenerator } from "@/components/gradient-generator";
import { JsonFormatter, Base64Converter, DiffChecker, JwtDecoder, CaseConverter } from "@/components/text-tools";
import { BarcodeGenerator, Base64Image } from "@/components/code-images";
import { BackgroundRemover, ImageUpscaler } from "@/components/picture-editor";
import { PdfStudio } from "@/components/pdf-studio";
import { CollageMaker, SocialMaker } from "@/components/graphic-studio";
import { ImageToText, ImageToExcel } from "@/components/image-reader";
import { SignatureGenerator } from "@/components/workbench/sign-canvas";
import { PassportPhoto } from "@/components/passport-photo";
import { WordCounter } from "@/components/word-counter";
import { RegexTester } from "@/components/regex-tester";
import { ToolWorkspace } from "@/components/tool-workspace";
import { breadcrumbLd, faqPageLd } from "@/lib/seo/json-ld";
import { siteUrl } from "@/lib/site";
import { TOOL_FAQ } from "@/lib/tool-faq";
import { relatedTools } from "@/lib/tool-areas";
import { getTool, TOOLS, type ToolId } from "@/lib/tools";

const editors: Partial<Record<ToolId, ComponentType>> = {
  "image-to-text": ImageToText,
  "image-to-excel": ImageToExcel,
  "signature-generator": SignatureGenerator,
  "passport-photo": PassportPhoto,
  "exam-photo": ExamPhotoStudio,
  "resume-builder": ResumeBuilder,
  "create-pdf": CreatePdfEditor,
  "password-generator": PasswordGenerator,
  "qr-generator": QrGenerator,
  "invoice-generator": InvoiceGenerator,
  "csv-studio": CsvStudio,
  "receipt-generator": ReceiptGenerator,
  "markdown-editor": MarkdownEditor,
  "file-inspector": FileInspector,
  "gradient-generator": GradientGenerator,
  "json-formatter": JsonFormatter,
  "base64-converter": Base64Converter,
  "diff-checker": DiffChecker,
  "jwt-decoder": JwtDecoder,
  "text-case-converter": CaseConverter,
  "background-remover": BackgroundRemover,
  "image-upscaler": ImageUpscaler,
  "barcode-generator": BarcodeGenerator,
  "base64-to-image": Base64Image,
  "pdf-studio": PdfStudio,
  "social-image-maker": SocialMaker,
  "collage-maker": CollageMaker,
  "word-counter": WordCounter,
  "regex-tester": RegexTester,
  "color-picker": ColorPicker,
};

type ToolPageProps = PageProps<"/tools/[slug]">;

export function generateStaticParams() {
  return TOOLS.map((tool) => ({ slug: tool.slug }));
}

export async function generateMetadata({
  params,
}: ToolPageProps): Promise<Metadata> {
  const { slug } = await params;
  const tool = getTool(slug);
  if (!tool) return {};

  const url = `/tools/${tool.slug}`;
  return {
    title: tool.seoTitle,
    description: tool.seoDescription,
    alternates: { canonical: url },
    openGraph: {
      title: tool.seoTitle,
      description: tool.seoDescription,
      url,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: tool.seoTitle,
      description: tool.seoDescription,
    },
  };
}

export default async function ToolPage({ params }: ToolPageProps) {
  const { slug } = await params;
  const tool = getTool(slug);
  if (!tool) notFound();

  // Same job first, then the rest of its kind.
  const related = relatedTools(tool, 8);

  const faq = TOOL_FAQ[tool.id];
  const Editor = editors[tool.id];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: tool.title,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    description: tool.seoDescription,
    url: siteUrl(`/tools/${tool.slug}`),
    featureList: [
      "No file upload",
      "Runs in the browser",
      "Free",
      "No watermark",
    ],
  };

  const howToLd = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: `How to use ${tool.title}`,
    description: tool.seoDescription,
    step: tool.seoHowTo.map((text, index) => ({
      "@type": "HowToStep",
      position: index + 1,
      text,
    })),
  };

  return (
    <div className="group/tool mx-auto max-w-[84rem] px-5 py-4 sm:px-8 sm:py-6">
      <OfflineNeeds tool={tool} />
      <JsonLd data={jsonLd} />
      <JsonLd data={howToLd} />
      <JsonLd data={faqPageLd(faq)} />
      <JsonLd
        data={breadcrumbLd([
          { name: "Home", path: "/" },
          { name: "Tools", path: "/tools" },
          { name: tool.title, path: `/tools/${tool.slug}` },
        ])}
      />

      {/* Small enough that the drop area, the reason people came, is on the first screen. Once a file
          is open on a wide screen, the settings card carries the name and this makes room. */}
      <div className="mb-5 flex items-start gap-3 sm:mb-6 sm:items-center sm:gap-4 lg:group-has-data-panes/tool:hidden">
        {Editor ? <ToolIcon id={tool.id} className="size-13 sm:size-20" /> : null}
        <div className="min-w-0 flex-1">
          <h1 className="text-balance text-[1.9rem] leading-none font-bold text-ink sm:text-5xl">
            {tool.title}
          </h1>
          <p className="mt-1.5 max-w-3xl text-[15px] leading-snug text-muted-foreground sm:mt-2 sm:text-base">
            {tool.description}
          </p>
        </div>
        <StarTool tool={{ id: tool.id, title: tool.title }} className="shrink-0 max-sm:size-10 max-sm:px-0" />
      </div>

      {/* Keyed so navigating between tools starts from a clean workspace. */}
      {Editor ? (
        <EditorUse key={tool.id} id={tool.id}><Editor /></EditorUse>
      ) : <ToolWorkspace key={tool.id} tool={tool} />}

      <section className="mt-20">
        <h2 className="text-balance text-4xl leading-none font-bold text-ink sm:text-5xl">
          How to use {tool.title}
        </h2>
        <ol className="mt-5 grid gap-3 sm:grid-cols-3">
          {tool.seoHowTo.map((step, index) => (
            <li
              key={step}
              className="float rounded-[1.5rem] p-6"
            >
              <p className="font-display text-4xl leading-none font-bold text-signal tabular-nums">
                {index + 1}
              </p>
              <p className="mt-3 leading-relaxed text-ink">{step}</p>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          {tool.seoDescription}
          {tool.ui === "ask"
            ? " The extracted text and your chat are sent to Google Gemini to get an answer, through our server or, with your own key, straight from this browser."
            : tool.ui === "translate" || tool.ui === "summarize"
              ? " The PDF itself stays in this tab; only its text goes to Google Gemini, through our server or, with your own key, straight from this browser."
              : " Processing never leaves this tab."}
        </p>
      </section>

      <FaqSection items={faq} />

      {related.length > 0 && (
        <section className="mt-20">
          <h2 className="text-balance text-4xl leading-none font-bold text-ink sm:text-5xl">
            {related.some(item => item.kind !== tool.kind) ? "Related tools" :
              `Related ${tool.kind === "pdf" ? "PDF" : tool.kind === "media" ? "video and audio" : tool.kind} tools`}
          </h2>
          <div className="mt-5">
            <ToolCardGrid tools={related} />
          </div>
        </section>
      )}
    </div>
  );
}

/** Pasted Markdown as a file, named after its first heading so the PDF gets a useful name. */
export function pastedMarkdown(text: string): File {
  const heading = /^#{1,6}[ \t]+(.+)$/m.exec(text)?.[1] ?? "";
  const name = heading
    .replace(/[^\p{L}\p{M}\p{N} -]/gu, "")
    .replace(/ +/g, " ")
    .trim()
    .slice(0, 60)
    .trim();
  return new File([text], `${name || "Pasted Markdown"}.md`, { type: "text/markdown" });
}

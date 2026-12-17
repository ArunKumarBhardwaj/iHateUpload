const words = new Intl.Segmenter(undefined, { granularity: "word" });
const characters = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const sentences = new Intl.Segmenter(undefined, { granularity: "sentence" });

export function countText(text: string) {
  let wordCount = 0, characterCount = 0, nonSpace = 0, sentenceCount = 0;
  for (const part of words.segment(text)) {
    if (part.isWordLike) wordCount++;
  }
  for (const { segment } of characters.segment(text)) {
    characterCount++;
    if (segment.trim()) nonSpace++;
  }
  for (const { segment } of sentences.segment(text)) {
    if (segment.trim()) sentenceCount++;
  }
  const paragraphs = text.trim() ? text.trim().split(/\r?\n[ \t]*\r?\n(?:[ \t]*\r?\n)*/).length : 0;
  return { words: wordCount, characters: characterCount, nonSpace, sentences: sentenceCount, paragraphs };
}

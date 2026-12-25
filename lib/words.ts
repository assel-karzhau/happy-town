export type ParsedWord = { english: string; translation: string };

/** One "word — translation" per line. A plain hyphen separates only when surrounded by spaces. */
export function parseWordLines(text: string): { words: ParsedWord[]; invalid: string[] } {
  const words: ParsedWord[] = [], invalid: string[] = [];
  for (const line of text.split("\n").map(value => value.trim()).filter(Boolean)) {
    const match = line.match(/^(.+?)(?:\s*[—–]\s*|\s+-\s+)(.+)$/);
    if (match) words.push({ english: match[1].trim(), translation: match[2].trim() });
    else invalid.push(line);
  }
  return { words, invalid };
}

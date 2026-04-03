// just cleans up extra whitespace and normalizes line endings
function trim(s: string) {
  return s.trim().replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n");
}

// this is the main function — it takes raw text and breaks it into small pieces
// each piece should be one idea, not a big wall of text
export const chunkText = (text: string): string[] => {
  const normalised = trim(text);

  // first check if the text has Q: A: style FAQ blocks
  // if yes, split each Q+A pair into its own chunk
  const faqQARegex = /(?:^|\n)(?:\d+\.\s+)?Q:\s+/g;
  const faqMatches = [...normalised.matchAll(faqQARegex)];

  if (faqMatches.length > 1) {
    const chunks: string[] = [];
    for (let i = 0; i < faqMatches.length; i++) {
      const start = faqMatches[i].index ?? 0;
      const end = faqMatches[i + 1]?.index ?? normalised.length;
      const chunk = normalised.slice(start, end).trim();
      if (chunk.length > 0) chunks.push(chunk);
    }
    return deduplicateStrings(chunks);
  }

  // if no FAQ format found, try splitting by blank lines (paragraphs)
  // this works well for plain text documents
  const paragraphs = normalised
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 20); // skip super short lines, probably not useful

  if (paragraphs.length > 1) {
    return deduplicateStrings(paragraphs);
  }

  // last resort — just slide a window of 800 chars with 150 char overlap
  // not ideal but better than one giant chunk
  const chunks: string[] = [];
  const chunkSize = 800;
  const overlap = 150;
  let i = 0;
  while (i < normalised.length) {
    chunks.push(normalised.slice(i, i + chunkSize));
    i += chunkSize - overlap;
  }
  return deduplicateStrings(chunks);
};

// removes exact duplicate strings from an array
// keeps the first one it sees, throws away the rest
export function deduplicateStrings(items: string[]): string[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = item.toLowerCase().replace(/\s+/g, " ").trim();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
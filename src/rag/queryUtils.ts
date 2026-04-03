// these are phrases we consider "small talk" — no point running RAG for these
// the AI can just reply naturally without needing to look anything up
const SMALL_TALK_PATTERNS = [
  "hello",
  "hi",
  "hey",
  "how are you",
  "what's up",
  "whats up",
  "good morning",
  "good evening",
  "good afternoon",
  "good night",
  "thanks",
  "thank you",
  "bye",
  "goodbye",
  "see you",
  "nice to meet you",
  "who are you", // the LLM already knows who it is, no need to fetch context
];

// returns true if the user is just chatting, not asking a real question
export function isSmallTalk(query: string): boolean {
  const q = query.toLowerCase().trim();
  return SMALL_TALK_PATTERNS.some((pattern) => q.includes(pattern));
}

// after we get results from the DB, sometimes the same chunk shows up twice
// this removes the duplicates before we pass anything to the AI
export function removeDuplicateResults(results: any[]): any[] {
  const seen = new Set<string>();
  return results.filter((doc) => {
    const key = (doc.text ?? "").toLowerCase().replace(/\s+/g, " ").trim();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// we don't want to dump 20 results into the prompt — just pick the best few
// results are already sorted by score so we just slice from the top
export function selectTopK(results: any[], k = 4): any[] {
  const sorted = results.some((r) => r.score !== undefined)
    ? [...results].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    : results;
  return sorted.slice(0, k);
}

// takes the top chunks and joins them into one clean string for the prompt
// uses a separator between chunks so the AI can tell where one ends and another begins
export function buildContext(topK: any[]): string {
  if (topK.length === 0) return "";
  return topK
    .map((doc) => (doc.text ?? "").trim())
    .filter(Boolean)
    .join("\n\n---\n\n");
}

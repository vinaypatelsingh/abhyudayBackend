import { VectorModel } from "../models/vectorModel";

// this runs both a vector search and a keyword search, then merges the results
// combining both gives us way better results than using just one method
export const hybridSearch = async (
  queryEmbedding: number[],
  queryText: string,
  topK = 10
) => {
  // give mongo enough candidates to find good matches — 10x is a safe number
  const numCandidates = Math.max(topK * 10, 100);

  // vector search — finds chunks that are semantically similar to the question
  const vectorResults = await VectorModel.aggregate([
    {
      $vectorSearch: {
        index: "vector",
        path: "embedding",
        queryVector: queryEmbedding,
        numCandidates,
        limit: topK,
      },
    },
    { $addFields: { vectorScore: { $meta: "vectorSearchScore" } } },
  ]);

  // keyword search — finds chunks that actually contain the words from the question
  const keywordResults = await VectorModel.find(
    { $text: { $search: queryText } },
    { score: { $meta: "textScore" }, text: 1, source: 1, topic: 1 }
  )
    .sort({ score: { $meta: "textScore" } })
    .limit(topK)
    .lean();

  // merge both result lists using RRF so the best of both gets surfaced first
  return reciprocalRankFusion(vectorResults, keywordResults);
};

// RRF (Reciprocal Rank Fusion) — a smart way to combine two ranked lists
// basically: the higher a doc ranks in either list, the higher its final score
// formula is: score += 1 / (k + rank) for each list it appears in
function reciprocalRankFusion(listA: any[], listB: any[], k = 60) {
  const scores = new Map<string, { doc: any; score: number }>();

  const addRankScores = (list: any[]) => {
    list.forEach((doc, i) => {
      const id = doc._id.toString();
      const prev = scores.get(id)?.score ?? 0;
      scores.set(id, { doc, score: prev + 1 / (k + i + 1) });
    });
  };

  addRankScores(listA);
  addRankScores(listB);

  // sort by final score and also put the score on each doc so controller can use it
  return [...scores.values()]
    .sort((a, b) => b.score - a.score)
    .map((v) => ({ ...v.doc, score: v.score }));
}
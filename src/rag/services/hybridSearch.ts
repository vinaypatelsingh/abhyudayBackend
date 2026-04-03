import { hybridSearch as originalHybridSearch } from "../hybridSearch";
import { createEmbedding } from "../embedding";

/**
 * A simplified wrapper for hybridSearch that handles embedding generation internally.
 * This makes it easier to use in LangChain tools that only provide a text query.
 */
export const hybridSearch = async (query: string) => {
  // 1. Generate the embedding for the query text
  const queryEmbedding = await createEmbedding(query);

  // 2. Perform the hybrid search (vector + keyword)
  // We pass the embedding, the original text, and a default topK
  return await originalHybridSearch(queryEmbedding, query);
};

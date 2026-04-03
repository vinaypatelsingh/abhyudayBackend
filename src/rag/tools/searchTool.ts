import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { hybridSearch } from "../services/hybridSearch";

/**
 * Step 2.1 — Create Tool (searchTool.ts)
 * This tool allows our Agent to fetch relevant data from the database.
 */
export const searchDocsTool = tool(
  async ({ query }: { query: string }) => {
    // 1. Perform hybrid search using our new service
    const docs = await hybridSearch(query);

    // 2. Return plain string (LangChain agents perform better with joined strings)
    // We join the results with newlines to help the model process them.
    return docs.map((d: any) => d.text).join("\n");
  },
  {
    name: "search_docs",
    description:
      "Use this tool to search relevant documents when the question requires factual or technical knowledge.",
    schema: z.object({
      query: z.string().describe("The user query rewritten as a search string.")
    })
  }
);

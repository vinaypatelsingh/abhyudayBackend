import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { PromptTemplate } from "@langchain/core/prompts";
import { z } from "zod";

/**
 * Query Planner Schema
 * We want the AI to return a clean, structured JSON object.
 * This tells us WHAT the user wants and HOW to search for it.
 */
const schema = z.object({
  rewritten_query: z.string().describe("The user's query rewritten to be more descriptive and optimized for search retrieval."),
  type: z.enum(["small_talk", "factual", "technical", "troubleshooting"]).describe("The category of the message.")
});

/**
 *  The "Brain" Prompt
 * This gives Gemini clear instructions on how to behave as a query optimizer.
 */
const prompt = PromptTemplate.fromTemplate(`
You are an AI query optimizer and planner.
Your goal is to take a raw user input and turn it into a high-quality search query for a RAG system.

Instructions:
1. If the query is ambiguous, expand it to be more specific.
2. Remove any conversational filler (e.g., "can you tell me about").
3. Classify the query into one of the four types:
   - 'small_talk': Greetings, thanks, or casual chat.
   - 'factual': Questions about bio, contact info, or general facts.
   - 'technical': Questions about code, tech stack, or architecture.
   - 'troubleshooting': Questions about errors, fixes, or "how to" fix something.

Input Query: {input}

Return a **compact JSON** object that matches this exact shape:
{{
  "rewritten_query": "string",
  "type": "small_talk" | "factual" | "technical" | "troubleshooting"
}}
Make sure the response contains **only** this JSON and nothing else.
`);

// Initialize the Gemini model via LangChain
// We use a low temperature (0) because we want precise, consistent results
const llm = new ChatGoogleGenerativeAI({
  model: "gemini-3-flash-preview", // Using the latest stable model available in this env
  maxOutputTokens: 2048,
  temperature: 0,
  apiKey: process.env.GEMINI_API_KEY || Object.keys(process.env).find(k => k.startsWith('GEMINI_API_KEY')) ? process.env[Object.keys(process.env).find(k => k.startsWith('GEMINI_API_KEY'))!] : undefined,
});

/**
 * planQuery
 * The main exported function that your controller will call.
 * This handles the orchestration between the prompt, the model, and the parser.
 */
export async function planQuery(userQuery: string) {
  console.log("Query Planner now runnning.......");
  try {
    const formattedPrompt = await prompt.format({
      input: userQuery
    });

    const response = await llm.invoke(formattedPrompt);

    console.log("Query Planner response :  ", response);

    // LangChain returns a BaseMessage, we need the content string
    const rawContent = typeof response.content === "string" ? response.content : JSON.stringify(response.content);
    
    // Clean up potential markdown code blocks if the LLM includes them
    const cleanedContent = rawContent.replace(/```json\n?|\n?```/g, "").trim();
    
    let parsed;
    try {
      const parsedObj = JSON.parse(cleanedContent);
      parsed = schema.parse(parsedObj); // Zod validation
    } catch (e) {
      console.warn("[QueryPlanner] JSON/Zod validation failed:", e);
      parsed = { rewritten_query: userQuery, type: "factual" as const };
    }

    return parsed;
  } catch (error) {
    console.error("[QueryPlanner] Error planning query:", error);
    // Fallback to avoid breaking the whole app
    return {
      rewritten_query: userQuery,
      type: "factual" as const
    };
  }
}

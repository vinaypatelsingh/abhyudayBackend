import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { createToolCallingAgent, AgentExecutor } from "langchain/agents";
import { ChatPromptTemplate, MessagesPlaceholder } from "@langchain/core/prompts";
import { searchDocsTool } from "../tools/searchTool";

// LLM
const llm = new ChatGoogleGenerativeAI({
  modelName: "gemini-pro",
  temperature: 0,
  apiKey: process.env.GEMINI_API_KEY || Object.keys(process.env).find(k => k.startsWith('GEMINI_API_KEY')) ? process.env[Object.keys(process.env).find(k => k.startsWith('GEMINI_API_KEY'))!] : undefined,
});

// Tools list
const tools = [searchDocsTool];

let agentExecutor: AgentExecutor;

/**
 * Step 2.2 — Initialize Agent
 * This must be called once at server startup.
 */
export async function initAgent() {
  console.log("[Agent] Initializing Tool Calling Agent...");
  
  try {
    // Standard prompt for Tool Calling Agents in LangChain
    const prompt = ChatPromptTemplate.fromMessages([
      ["system", `
You are an intelligent AI assistant.

Rules:
- Use "search_docs" tool when query needs knowledge.
- Do NOT hallucinate.
- If unsure → call the tool.
`],
      ["human", "{input}"],
      // Required for Tool Calling Agents to track intermediate tool calls
      new MessagesPlaceholder("agent_scratchpad"),
    ]);

    // Create the agent
    const agent = await createToolCallingAgent({
      llm: llm as any,
      tools,
      prompt,
    });

    // Create the executor
    // @ts-ignore - Type conflict in LangChain 0.2.x stream types
    agentExecutor = new AgentExecutor({
      agent,
      tools,
      verbose: true,
    });

    console.log("[Agent] Ready.");
  } catch (err) {
    console.error("[Agent] Initialization failed:", err);
    throw err;
  }
}

/**
 * Run function used by the controller
 */
export async function runAgent(query: string) {
  if (!agentExecutor) {
    throw new Error("Agent not initialized. Call initAgent() first when the server starts.");
  }

  console.log(`[Agent: Thinking] ${query}`);
  
  const result = await agentExecutor.invoke({
    input: query
  });

  return result.output;
}

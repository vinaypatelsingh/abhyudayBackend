import { Request, Response } from "express";
import { chatModel } from "../config/gemini";
import { hybridSearch } from "../rag/services/hybridSearch";

export const detectFakeNews = async (req: Request, res: Response) => {
  try {
    const { text } = req.body;
    if (!text || typeof text !== "string") {
      res.status(400).json({ error: "text field is required and must be a string" });
      return;
    }

    console.log(`\n[Fake News] 1. Analyzing News Text: "${text.substring(0, 50)}..."`);

    // 1. Web Search using NewsAPI
    console.log(`[Fake News] 2. Searching Web for real-world context using NewsAPI...`);
    let webContext = "";
    try {
      const url = `https://newsapi.org/v2/everything?q=modi&apiKey=7de6fc875b784daf9df77c3a1802d7a2`;
      
      const response = await fetch(url);
      const data = await response.json();

      if (data.status === "ok" && data.articles && data.articles.length > 0) {
        const topResults = data.articles.slice(0, 5);
        webContext = topResults.map((r: any) => `Title: ${r.title}\nSnippet: ${r.description}\nSource: ${r.url}`).join("\n\n");
      } else {
        webContext = "No relevant web search results found.";
      }
    } catch (e) {
      console.error("[Fake News] Web search failed:", e);
      webContext = "No web search results available.";
    }

    // 2. Internal RAG Search
    console.log(`[Fake News] 3. Searching internal Knowledge Base (RAG)...`);
    let ragContext = "";
    try {
      const docs = await hybridSearch(text);
      if (docs.length > 0) {
        ragContext = docs.slice(0, 3).map((d: any) => d.text).join("\n\n");
      } else {
        ragContext = "No internal documents matched this topic.";
      }
    } catch (e) {
      console.error("[Fake News] RAG search failed:", e);
      ragContext = "Internal database search unavailable.";
    }

    // 3. AI Evaluation
    console.log(`[Fake News] 4. Evaluating truthfulness using Gemini...`);
    
    const prompt = `You are an expert fact-checker and AI analyzer communicating directly with the user to evaluate suspicious news. 
Analyze the provided Suspicious News Text against the gathered Verified Contexts (from Web Search and Internal Documents).
Determine if the news is Real, Fake, or Misleading based on the facts in the context.

Important formatting and persona rules for the "explanation":
1. Format your explanation using clear markdown bullet points.
2. Adopt the persona of a helpful human-like analyzer directly explaining to the user (e.g., "I investigated this claim and found...", "Recent reports indicate...").
3. DO NOT use phrases like "the provided web context says" or "based on the provided contexts". Keep the illusion of being an independent agent doing the research.

Respond ONLY with a valid JSON object matching this exact structure (do not include markdown formatting or backticks, just the raw JSON object string):
{
  "verdict": "Real" | "Fake" | "Misleading",
  "confidence": <integer between 0 and 100>,
  "explanation": "Detailed, bulleted markdown explanation of your findings, written directly to the user."
}

---
Suspicious News Text:
${text}

---
Verified Web Context:
${webContext}

---
Verified Internal Context (RAG):
${ragContext}
`;

    const result = await chatModel.generateContent(prompt);
    let answerText = result.response.text();
    
    answerText = answerText.replace(/```json/gi, "").replace(/```/g, "").trim();
    
    let evaluationResponse;
    try {
        evaluationResponse = JSON.parse(answerText);
    } catch (e) {
        evaluationResponse = {
            verdict: "Unknown",
            confidence: 0,
            explanation: answerText
        };
    }

    console.log(`[Fake News] 5. Verdict generated: ${evaluationResponse.verdict} (${evaluationResponse.confidence}%)`);

    res.json(evaluationResponse);

  } catch (error: any) {
    console.error("[Fake News] ❌ Error in detectFakeNews:", error);
    res.status(500).json({ error: error.message || "Something went wrong during fake news detection" });
  }
};

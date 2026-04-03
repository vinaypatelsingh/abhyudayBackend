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

    // 1. Web Search using Google Custom Search API
    console.log(`[Fake News] 2. Searching Web for real-world context using Google Custom Search...`);
    let webContext = "";
    try {
      const apiKey = process.env.GOOGLE_API_KEY;
      const searchEngineId = process.env.GOOGLE_CX;

      if (!apiKey || !searchEngineId) {
        console.warn("[Fake News] GOOGLE_API_KEY or GOOGLE_CX is not configured.");
        webContext = "Web search skipped: missing Google Custom Search API credentials.";
      } else {
        const queryParams = new URLSearchParams({
          key: apiKey,
          cx: searchEngineId,
          q: text,
        });

        const response = await fetch(`https://www.googleapis.com/customsearch/v1?${queryParams.toString()}`);
        
        if (!response.ok) {
          throw new Error(`Google API responded with status ${response.status}: ${await response.text()}`);
        }

        const data = await response.json();
        
        if (data.items && data.items.length > 0) {
          const topResults = data.items.slice(0, 3);
          webContext = topResults.map((r: any) => `Title: ${r.title}\nSnippet: ${r.snippet}\nSource: ${r.link}`).join("\n\n");
        } else {
          webContext = "No relevant web search results found.";
        }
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
    
    const prompt = `You are an expert fact-checker evaluating suspicious news. 
Analyze the provided Suspicious News Text against the provided Verified Contexts (from Web Search and Internal Documents).
Determine if the news is Real, Fake, or Misleading based ON THE PROVIDED CONTEXT. If the context doesn't have enough info, clearly state it and give your best assessment using general knowledge, but flag it as uncertain.

Respond ONLY with a valid JSON object matching this exact structure (do not include markdown formatting or backticks, just the raw JSON object string):
{
  "verdict": "Real" | "Fake" | "Misleading",
  "confidence": <integer between 0 and 100>,
  "explanation": "A concise explanation of why it is deemed such, citing the provided context if possible."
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

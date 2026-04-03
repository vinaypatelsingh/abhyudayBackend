import { GoogleGenAI } from "@google/genai";

// Gather all GEMINI_API_KEYs from environment variables dynamically
const apiKeys: string[] = Object.keys(process.env)
  .filter(key => key.startsWith('GEMINI_API_KEY'))
  .sort()
  .map(key => process.env[key] as string)
  .filter(key => Boolean(key) && key.trim() !== "");

if (apiKeys.length === 0) {
  console.error("No Gemini API keys found in environment variables.");
}

let currentKeyIndex = 0;
let client = new GoogleGenAI({
  apiKey: apiKeys[currentKeyIndex] || ""
});

const executeWithFailover = async <T>(operation: (currentClient: GoogleGenAI) => Promise<T>): Promise<T> => {
  let attempts = 0;
  
  while (attempts < apiKeys.length) {
    const attemptKeyIndex = currentKeyIndex;
    
    try {
      return await operation(client);
    } catch (error: any) {
      console.error(`[Gemini] Error with API key at index ${attemptKeyIndex}:`, error.message || error);
      attempts++;
      
      if (attempts >= apiKeys.length) {
        console.error("All Gemini API keys have failed entirely.");
        throw error;
      }
      
      if (currentKeyIndex === attemptKeyIndex) {
        currentKeyIndex++;
        if (currentKeyIndex < apiKeys.length) {
          console.log(`[Gemini] Switching to API key at index ${currentKeyIndex}`);
          client = new GoogleGenAI({
            apiKey: apiKeys[currentKeyIndex]
          });
        }
      }
    }
  }
  
  throw new Error("Failed to execute operation after attempting all API keys.");
};

export const embeddingModel = {
  embedContent: async (text: string) => {
    return executeWithFailover(async (currentClient) => {
      const response = await currentClient.models.embedContent({
        // 004 is retired; use this stable replacement
        model: "gemini-embedding-001", 
        contents: [{ parts: [{ text }] }],
      });
      
      if (!response.embeddings || response.embeddings.length === 0) {
        throw new Error("No embeddings returned from Gemini API");
      }

      const embeddingObj = response.embeddings[0];

      // Safe check: ensure .values exists and is a non-empty number array
      if (!embeddingObj?.values || !Array.isArray(embeddingObj.values) || embeddingObj.values.length === 0) {
        throw new Error(
          `Gemini embedding response missing .values array. Received shape: ${JSON.stringify(Object.keys(embeddingObj ?? {}))}`
        );
      }

      return {
        embedding: embeddingObj
      };
    });
  }
};

export const chatModel = {
  generateContent: async (prompt: string) => {
    return executeWithFailover(async (currentClient) => {
      const response = await currentClient.models.generateContent({
        model: "gemini-3-flash-preview",
        // Wrap the prompt in the correct role/parts structure
        contents: [{ role: "user", parts: [{ text: prompt }] }],
      });

      return {
        response: {
          text: () => response.text || ""
        }
      };
    });
  }
};
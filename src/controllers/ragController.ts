import { Request, Response } from "express";
import { chunkText, deduplicateStrings } from "../rag/chunkText";
import { createEmbedding } from "../rag/embedding";
import { VectorModel } from "../models/vectorModel";
import { loadFile } from "../utils/fileLoader";
import { chatModel } from "../config/gemini";
import { hybridSearch } from "../rag/services/hybridSearch";
import { planQuery } from "../langchain/queryPlanner";

// handles file uploads — reads the file, chunks it, and stores it in the DB
export const uploadDocument = async (req: Request, res: Response) => {
  try {
    const filePath = req.file?.path;

    if (!filePath) {
      res.status(400).json({ error: "No file uploaded" });
      return;
    }

    const text = loadFile(filePath);

    // split the text into smart chunks — one idea per chunk
    const rawChunks = chunkText(text);

    // remove any duplicates from the chunks before we even touch the DB
    const chunks = deduplicateStrings(rawChunks);

    console.log(`[Upload] ${rawChunks.length} raw chunks → ${chunks.length} after dedup`);

    // check what's already in the DB so we don't store the same thing twice
    const existingDocs = await VectorModel.find({}, { text: 1, _id: 0 }).lean();
    const existingTexts = new Set(
      existingDocs.map((d: any) =>
        (d.text ?? "").toLowerCase().replace(/\s+/g, " ").trim()
      )
    );

    // only keep chunks that aren't already saved
    const newChunks = chunks.filter((chunk) => {
      const key = chunk.toLowerCase().replace(/\s+/g, " ").trim();
      return !existingTexts.has(key);
    });

    console.log(`[Upload] ${newChunks.length} genuinely new chunks to index`);

    let indexed = 0;
    for (const chunk of newChunks) {
      const embedding = await createEmbedding(chunk);
      await VectorModel.create({ text: chunk, embedding });
      indexed++;
    }

    res.json({
      message: "Document trained successfully",
      totalChunks: rawChunks.length,
      uniqueChunks: chunks.length,
      newlyIndexed: indexed,
      skipped: chunks.length - indexed,
    });

  } catch (error: any) {
    console.error("uploadDocument error:", error);
    res.status(500).json({ error: error.message || "Failed to upload document" });
  }
};


// handles the chat — takes a question and returns an AI answer
export const askQuestion = async (req: Request, res: Response) => {
  try {
    const { question } = req.body;
    
    console.log(`\n[RAG Flow] 1. Received new question: "${question}"`);

    if (!question || typeof question !== "string") {
      console.log(`[RAG Flow] ❌ Invalid question format received.`);
      res.status(400).json({ error: "question field is required and must be a string" });
      return;
    }

    console.log(`[RAG Flow] 2. Planning query to determine intent...`);
    const plan = await planQuery(question);
    console.log(`[RAG Flow]    Detected Intent: ${plan.type}`);

    // If it's general small talk, respond nicely and skip the database search
    if (plan.type === "small_talk") {
      console.log(`[RAG Flow] 3. Small talk detected. Skipping vector search.`);
      const prompt = `The user said: "${question}". Respond naturally, kindly, and briefly.`;
      
      console.log(`[RAG Flow] 4. Sending direct chat prompt to Gemini...`);
      const result = await chatModel.generateContent(prompt);
      const answer = result.response.text();
      
      console.log(`[RAG Flow] 5. Received answer from Gemini: "${answer.slice(0, 50)}..."`);
      return res.json({ answer });
    }

    // Standard RAG flow for factual/technical queries
    console.log(`[RAG Flow] 3. Searching vector database using rewritten query: "${plan.rewritten_query}"...`);
    const docs = await hybridSearch(plan.rewritten_query);
    const context = docs.map((d: any) => d.text).join("\n\n");
    
    console.log(`[RAG Flow] 4. Found ${docs.length} relevant document chunks.`);

    const prompt = `You are an intelligent AI assistant.
Use the following context to answer the user's question. If the answer to their question is not contained in the context at all, say that you don't know based on the provided documents.

Context:
${context}

User Input: ${question}

Answer:`;

    console.log(`[RAG Flow] 5. Sending context and question to Gemini for generation...`);
    const result = await chatModel.generateContent(prompt);

    const answer = result.response.text();
    console.log(`[RAG Flow] 6. Received answer from Gemini: "${answer.slice(0, 50)}..."`);

    res.json({ answer });

  } catch (error: any) {
    console.error("[RAG Flow] ❌ error in askQuestion controller:", error);
    res.status(500).json({ error: error.message || "Something went wrong" });
  }
};

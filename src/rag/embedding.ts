import { embeddingModel } from "../config/gemini";

export const createEmbedding = async (text: string): Promise<number[]> => {

    const result = await embeddingModel.embedContent(text);

    // Safe guard: .values must exist and be a number[] (validated in gemini.ts too)
    const values = result.embedding?.values;

    if (!values || !Array.isArray(values) || values.length === 0) {
        throw new Error(
            `createEmbedding: embedding.values is missing or empty for input: "${text.slice(0, 60)}..."`
        );
    }

    return values;

};

/// IT CONVERT CHUNKS TEXT INTO THE VECTORS 
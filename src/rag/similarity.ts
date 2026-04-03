export const cosineSimilarity = (vecA: number[], vecB: number[]) => {

    let dot = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < vecA.length; i++) {

        dot += vecA[i] * vecB[i];
        normA += vecA[i] * vecA[i];
        normB += vecB[i] * vecB[i];

    }

    normA = Math.sqrt(normA);
    normB = Math.sqrt(normB);

    return dot / (normA * normB);

};

// THIS FOR FINDING THE MOST COMMON CHUNKS THEN WE WILL CO RELATE IT
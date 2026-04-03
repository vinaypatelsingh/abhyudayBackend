import { getIndex } from "./createIndex";

export const askQuestion = async (question: string) => {
    const index = getIndex();

    if (!index) {
        throw new Error("Index not initialized");
    }

    const queryEngine = index.asQueryEngine();

    const response = await queryEngine.query({
        query: question,
    });

    return response.toString();
};

import { VectorStoreIndex } from "llamaindex";
import { SimpleDirectoryReader } from "@llamaindex/readers/directory";

let index: VectorStoreIndex | null = null;

export const createIndex = async () => {
    const documents = await new SimpleDirectoryReader().loadData({
        directoryPath: "./documents",
    });

    index = await VectorStoreIndex.fromDocuments(documents);

    console.log("RAG Index Created");

    return index;
};

export const getIndex = () => index;

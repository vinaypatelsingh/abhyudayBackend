import mongoose from "mongoose";

const vectorSchema = new mongoose.Schema({

    text: String,
    embedding: [Number]

});
vectorSchema.index({ text: "text" }); // enable BM25-style keyword search

export const VectorModel = mongoose.model("Vector", vectorSchema);

import express from "express";
import multer from "multer";
import { uploadDocument, askQuestion } from "../controllers/ragController";
import { detectFakeNews } from "../controllers/newsController";

const router = express.Router();

const upload = multer({ dest: "uploads/" });

router.post("/upload", upload.single("file"), uploadDocument);

router.post("/ask", askQuestion);

// Fake News Detection Endpoint
router.post("/detect-news", detectFakeNews);

export default router;

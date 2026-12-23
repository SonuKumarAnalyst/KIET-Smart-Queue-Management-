import express from "express";
import { queryChatbot, draftFlowBotRequest } from "../controllers/chatbotController.js";

const router = express.Router();

router.post("/query", queryChatbot);
router.post("/flowbot-draft", draftFlowBotRequest);

export default router;

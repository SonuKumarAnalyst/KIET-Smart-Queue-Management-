import express from "express";
import {
  queryChatbot,
  draftFlowBotRequest,
  speakFlowBotText,
  agentExecuteFlowBot,
} from "../controllers/chatbotController.js";

const router = express.Router();

router.post("/query", queryChatbot);
router.post("/flowbot-draft", draftFlowBotRequest);
router.post("/speak", speakFlowBotText);
router.post("/agent-execute", agentExecuteFlowBot);

export default router;

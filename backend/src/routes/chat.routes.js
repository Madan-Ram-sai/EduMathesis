import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import {
  deleteMessage,
  editMessage,
  getConversation,
  listChatRequests,
  listConversations,
  listMessages,
  markConversationRead,
  respondToChatRequest,
  searchChatUsers,
  sendChatRequest,
  sendMessage,
} from "../controllers/chat.controller.js";

const router = Router();
router.use(verifyJWT);

// User discovery
router.get("/users", searchChatUsers);

// Chat requests
router.get("/requests", listChatRequests);
router.post("/requests", sendChatRequest);
router.patch("/requests/:id/respond", respondToChatRequest);

// Conversations
router.get("/conversations", listConversations);
router.get("/conversations/:id", getConversation);
router.patch("/conversations/:id/read", markConversationRead);
router.get("/conversations/:id/messages", listMessages);
router.post("/conversations/:id/messages", sendMessage);

// Messages
router.patch("/messages/:id", editMessage);
router.delete("/messages/:id", deleteMessage);

export default router;

import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import {
  deleteMessageService,
  editMessageService,
  getConversationService,
  listChatRequestsService,
  listConversationsService,
  listMessagesService,
  markConversationReadService,
  respondToChatRequestService,
  searchChatUsersService,
  sendChatRequestService,
  sendMessageService,
} from "../services/chat.service.js";

/* ---------- User discovery ---------- */

export const searchChatUsers = asyncHandler(async (req, res) => {
  const users = await searchChatUsersService(req.user, req.query);
  return res.status(200).json(new ApiResponse(200, users, "OK"));
});

/* ---------- Chat requests ---------- */

export const sendChatRequest = asyncHandler(async (req, res) => {
  const request = await sendChatRequestService(req.user, req.body ?? {});
  return res
    .status(201)
    .json(new ApiResponse(201, request, "Chat request sent"));
});

export const listChatRequests = asyncHandler(async (req, res) => {
  const requests = await listChatRequestsService(req.user, req.query);
  return res.status(200).json(new ApiResponse(200, requests, "OK"));
});

export const respondToChatRequest = asyncHandler(async (req, res) => {
  const result = await respondToChatRequestService(
    req.user,
    req.params.id,
    req.body ?? {},
  );
  const accepted = result.request?.status === "accepted";
  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        result,
        accepted ? "Chat request accepted" : "Chat request rejected",
      ),
    );
});

/*  Conversations  */

export const listConversations = asyncHandler(async (req, res) => {
  const conversations = await listConversationsService(req.user);
  return res.status(200).json(new ApiResponse(200, conversations, "OK"));
});

export const getConversation = asyncHandler(async (req, res) => {
  const conversation = await getConversationService(req.user, req.params.id);
  return res.status(200).json(new ApiResponse(200, conversation, "OK"));
});

export const markConversationRead = asyncHandler(async (req, res) => {
  const result = await markConversationReadService(req.user, req.params.id);
  return res
    .status(200)
    .json(new ApiResponse(200, result, "Conversation marked as read"));
});

/*  Chat messages  */

export const listMessages = asyncHandler(async (req, res) => {
  const messages = await listMessagesService(
    req.user,
    req.params.id,
    req.query,
  );
  return res.status(200).json(new ApiResponse(200, messages, "OK"));
});

export const sendMessage = asyncHandler(async (req, res) => {
  const message = await sendMessageService(
    req.user,
    req.params.id,
    req.body ?? {},
  );
  return res.status(201).json(new ApiResponse(201, message, "Message sent"));
});

export const editMessage = asyncHandler(async (req, res) => {
  const message = await editMessageService(
    req.user,
    req.params.id,
    req.body ?? {},
  );
  return res.status(200).json(new ApiResponse(200, message, "Message updated"));
});

export const deleteMessage = asyncHandler(async (req, res) => {
  const result = await deleteMessageService(req.user, req.params.id);
  return res.status(200).json(new ApiResponse(200, result, "Message deleted"));
});

import http from "./http";

const data = (response) => response.data.data;

export const searchChatUsers = (params = {}) =>
  http.get("/chats/users", { params }).then(data);

export const sendChatRequest = (receiverId) =>
  http.post("/chats/requests", { receiverId }).then(data);

export const listChatRequests = (params = {}) =>
  http.get("/chats/requests", { params }).then(data);

export const respondToChatRequest = (id, status) =>
  http.patch(`/chats/requests/${id}/respond`, { status }).then(data);

export const listConversations = () => http.get("/chats/conversations").then(data);

export const getConversation = (id) => http.get(`/chats/conversations/${id}`).then(data);

export const markConversationRead = (id) =>
  http.patch(`/chats/conversations/${id}/read`).then(data);

export const listMessages = (conversationId, params = {}) =>
  http.get(`/chats/conversations/${conversationId}/messages`, { params }).then(data);

export const sendMessage = (conversationId, content) =>
  http.post(`/chats/conversations/${conversationId}/messages`, { content }).then(data);

export const editMessage = (messageId, content) =>
  http.patch(`/chats/messages/${messageId}`, { content }).then(data);

export const deleteMessage = (messageId) =>
  http.delete(`/chats/messages/${messageId}`).then(data);

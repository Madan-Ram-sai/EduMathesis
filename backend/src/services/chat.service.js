import { prisma } from "../db/index.js";
import { ApiError } from "../utils/ApiError.js";
import { assertUuid, int, paging, str } from "../utils/validate.js";
import { cursorOrder, cursorWhere, pageOf } from "../utils/cursor.js";
import { conversationAccessService } from "./access.service.js";
import { authorSelect } from "./content.service.js";
import { createNotificationService } from "./notifications.services.js";
import { emitToUser, emitToUsers } from "../sockets/index.js";
import {
  CHAT_DEFAULTS,
  NOTIFICATION_REF_TYPES,
  NOTIFICATION_TYPES,
} from "../constants.js";

const REQUEST_BOXES = ["received", "sent"];
const REQUEST_STATUSES = ["pending", "accepted", "rejected"];
const REQUEST_RESPONSES = ["accepted", "rejected"];

const userSummary = { select: authorSelect };
const messageWithSender = { sender: userSummary };
const requestWithUsers = { sender: userSummary, receiver: userSummary };

const pairUsers = (firstId, secondId) => {
  const [userOneId, userTwoId] = [firstId.toLowerCase(), secondId.toLowerCase()].sort();
  return { userOneId, userTwoId };
};

const findActiveUser = async (userId) => {
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: authorSelect,
  });
  if (!user) throw new ApiError(404, "User not found");
  return user;
};

export const searchChatUsersService = async (user, query = {}) => {
  const q = String(query.q ?? "").trim();
  const take = int(query.limit, "limit", { min: 1, max: 20, def: 12 });
  const users = await prisma.user.findMany({
    where: {
      deletedAt: null,
      id: { not: user.id },
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { username: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    select: authorSelect,
    orderBy: [{ name: "asc" }, { id: "asc" }],
    take,
  });
  if (users.length === 0) return [];

  const userIds = users.map(({ id }) => id);
  const [conversations, pendingRequests] = await Promise.all([
    prisma.conversation.findMany({
      where: {
        OR: [
          { userOneId: user.id, userTwoId: { in: userIds } },
          { userTwoId: user.id, userOneId: { in: userIds } },
        ],
      },
      select: { id: true, userOneId: true, userTwoId: true },
    }),
    prisma.chatRequest.findMany({
      where: {
        status: "pending",
        OR: [
          { senderId: user.id, receiverId: { in: userIds } },
          { receiverId: user.id, senderId: { in: userIds } },
        ],
      },
      select: { id: true, senderId: true, receiverId: true },
    }),
  ]);

  const conversationByUserId = new Map(
    conversations.map((conversation) => [
      conversation.userOneId === user.id
        ? conversation.userTwoId
        : conversation.userOneId,
      conversation.id,
    ]),
  );
  const pendingByUserId = new Map(
    pendingRequests.map((request) => [
      request.senderId === user.id ? request.receiverId : request.senderId,
      request,
    ]),
  );

  return users.map((chatUser) => {
    const conversationId = conversationByUserId.get(chatUser.id);
    if (conversationId) {
      return { ...chatUser, connection: { status: "connected", conversationId } };
    }
    const pending = pendingByUserId.get(chatUser.id);
    if (pending) {
      return {
        ...chatUser,
        connection:
          pending.senderId === user.id
            ? { status: "request_sent", requestId: pending.id }
            : { status: "request_received", requestId: pending.id },
      };
    }
    return { ...chatUser, connection: { status: "none" } };
  });
};

/* 
 * CHAT REQUESTS
 */

export const sendChatRequestService = async (user, body) => {
  const receiverId = assertUuid(body.receiverId, "receiverId").toLowerCase();
  if (receiverId === user.id) {
    throw new ApiError(400, "You cannot send a chat request to yourself");
  }

  const receiver = await findActiveUser(receiverId);
  const pair = pairUsers(user.id, receiverId);

  const existingConversation = await prisma.conversation.findUnique({
    where: { userOneId_userTwoId: pair },
    select: { id: true },
  });
  if (existingConversation) {
    throw new ApiError(409, "You already have a conversation with this user");
  }

  const existingRequest = await prisma.chatRequest.findFirst({
    where: {
      status: "pending",
      OR: [
        { senderId: user.id, receiverId },
        { senderId: receiverId, receiverId: user.id },
      ],
    },
    orderBy: { createdAt: "desc" },
  });
  if (existingRequest) {
    if (existingRequest.senderId === user.id) {
      throw new ApiError(409, "You already have a pending chat request with this user");
    }
    throw new ApiError(
      409,
      "This user has already sent you a chat request. Accept it to start chatting.",
    );
  }

  const request = await prisma.$transaction(async (tx) => {
    const created = await tx.chatRequest.create({
      data: { senderId: user.id, receiverId },
      include: requestWithUsers,
    });

    await createNotificationService(
      {
        userId: receiverId,
        type: NOTIFICATION_TYPES.CHAT_REQUEST,
        refType: NOTIFICATION_REF_TYPES.CHAT_REQUEST,
        refId: created.id,
        message: `${user.name} sent you a chat request`,
      },
      tx,
    );

    return created;
  });

  emitToUser(receiverId, "chat:request:new", request);
  return request;
};

export const listChatRequestsService = async (user, query = {}) => {
  const box = String(query.type ?? "received").toLowerCase();
  if (!REQUEST_BOXES.includes(box)) {
    throw new ApiError(400, `type must be one of ${REQUEST_BOXES.join(", ")}`);
  }

  const status = query.status ? String(query.status).toLowerCase() : null;
  if (status && status !== "all" && !REQUEST_STATUSES.includes(status)) {
    throw new ApiError(400, `status must be one of ${REQUEST_STATUSES.join(", ")}`);
  }

  const { page, limit, skip } = paging(query);
  const where = {
    ...(box === "sent" ? { senderId: user.id } : { receiverId: user.id }),
    ...(status && status !== "all" ? { status } : {}),
  };

  const [items, total] = await Promise.all([
    prisma.chatRequest.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      include: requestWithUsers,
      skip,
      take: limit,
    }),
    prisma.chatRequest.count({ where }),
  ]);

  return { items, total, page, limit };
};

export const respondToChatRequestService = async (user, requestId, body) => {
  assertUuid(requestId, "chat request id");
  const status = String(body.status ?? "").toLowerCase();
  if (!REQUEST_RESPONSES.includes(status)) {
    throw new ApiError(400, "status must be accepted or rejected");
  }

  const result = await prisma.$transaction(async (tx) => {
    const request = await tx.chatRequest.findUnique({ where: { id: requestId } });
    if (!request) throw new ApiError(404, "Chat request not found");
    if (request.receiverId !== user.id) {
      throw new ApiError(403, "Only the receiver can respond to this chat request");
    }
    if (request.status !== "pending") {
      throw new ApiError(400, `This chat request has already been ${request.status}`);
    }

    const respondedAt = new Date();
    const { count } = await tx.chatRequest.updateMany({
      where: { id: requestId, status: "pending" },
      data: { status, respondedAt },
    });
    if (count !== 1) {
      throw new ApiError(409, "This chat request has already been responded to");
    }

    let conversation = null;
    if (status === "accepted") {
      const pair = pairUsers(request.senderId, request.receiverId);
      conversation = await tx.conversation.upsert({
        where: { userOneId_userTwoId: pair },
        create: pair,
        update: {},
      });
    }

    // Accepting or rejecting the request clears its notification for the receiver.
    await tx.notification.updateMany({
      where: {
        userId: user.id,
        type: NOTIFICATION_TYPES.CHAT_REQUEST,
        refType: NOTIFICATION_REF_TYPES.CHAT_REQUEST,
        refId: requestId,
        isRead: false,
      },
      data: { isRead: true, unreadCount: 0 },
    });

    const updatedRequest = await tx.chatRequest.findUnique({
      where: { id: requestId },
      include: requestWithUsers,
    });

    return { request: updatedRequest, conversation };
  });

  emitToUsers(
    [result.request.senderId, result.request.receiverId],
    "chat:request:updated",
    result,
  );
  return result;
};

/* 
 * CONVERSATIONS
 */

export const listConversationsService = async (user) => {
  const rows = await prisma.conversation.findMany({
    where: {
      OR: [{ userOneId: user.id }, { userTwoId: user.id }],
      userOne: { deletedAt: null },
      userTwo: { deletedAt: null },
    },
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    include: {
      userOne: userSummary,
      userTwo: userSummary,
      messages: {
        where: { deletedAt: null },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 1,
        include: messageWithSender,
      },
    },
  });

  const conversationIds = rows.map(({ id }) => id);
  const unreadRows = conversationIds.length
    ? await prisma.chatMessage.groupBy({
        by: ["conversationId"],
        where: {
          conversationId: { in: conversationIds },
          senderId: { not: user.id },
          isRead: false,
          deletedAt: null,
        },
        _count: { _all: true },
      })
    : [];
  const unreadByConversation = new Map(
    unreadRows.map(({ conversationId, _count }) => [conversationId, _count._all]),
  );

  return rows.map(({ userOne, userTwo, messages, ...conversation }) => {
    const otherUser = userOne.id === user.id ? userTwo : userOne;
    const lastMessage = messages[0] ?? null;
    return {
      ...conversation,
      otherUser,
      lastMessage,
      lastMessageAt: lastMessage?.createdAt ?? null,
      unreadCount: unreadByConversation.get(conversation.id) ?? 0,
    };
  });
};

export const getConversationService = async (user, conversationId) => {
  const { userOne, userTwo, ...conversation } = await conversationAccessService(
    user,
    conversationId,
    { include: { userOne: userSummary, userTwo: userSummary } },
  );
  return {
    ...conversation,
    otherUser: userOne.id === user.id ? userTwo : userOne,
  };
};

export const markConversationReadService = async (user, conversationId) => {
  const conversation = await conversationAccessService(user, conversationId);
  const [{ count }] = await prisma.$transaction([
    prisma.chatMessage.updateMany({
      where: {
        conversationId,
        senderId: { not: user.id },
        isRead: false,
        deletedAt: null,
      },
      data: { isRead: true },
    }),
    prisma.notification.updateMany({
      where: {
        userId: user.id,
        type: NOTIFICATION_TYPES.CHAT_MESSAGE,
        refType: NOTIFICATION_REF_TYPES.CONVERSATION,
        refId: conversationId,
        isRead: false,
      },
      data: { isRead: true, unreadCount: 0 },
    }),
  ]);
  const otherUserId =
    conversation.userOneId === user.id
      ? conversation.userTwoId
      : conversation.userOneId;
  emitToUsers(
    [user.id, otherUserId],
    "conversation:read",
    { conversationId, readerId: user.id, updatedCount: count },
  );
  return { updatedCount: count };
};

/* 
 * CHAT MESSAGES
 */

export const listMessagesService = async (user, conversationId, query = {}) => {
  await conversationAccessService(user, conversationId);
  const take = int(query.limit, "limit", {
    min: 1,
    max: CHAT_DEFAULTS.MAX_MESSAGE_LIMIT,
    def: CHAT_DEFAULTS.MESSAGE_LIMIT,
  });

  const rows = await prisma.chatMessage.findMany({
    where: {
      conversationId,
      deletedAt: null,
      ...cursorWhere(query.cursor),
    },
    orderBy: cursorOrder,
    take: take + 1,
    include: messageWithSender,
  });

  return pageOf(rows, take);
};

export const sendMessageService = async (user, conversationId, body) => {
  const content = str(body.content, "content", {
    max: CHAT_DEFAULTS.MESSAGE_MAX_LENGTH,
  });
  const conversation = await conversationAccessService(user, conversationId);
  const receiverId =
    conversation.userOneId === user.id ? conversation.userTwoId : conversation.userOneId;

  const message = await prisma.$transaction(async (tx) => {
    const created = await tx.chatMessage.create({
      data: { conversationId, senderId: user.id, content },
      include: messageWithSender,
    });

    await tx.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });

    await createNotificationService(
      {
        userId: receiverId,
        type: NOTIFICATION_TYPES.CHAT_MESSAGE,
        refType: NOTIFICATION_REF_TYPES.CONVERSATION,
        refId: conversationId,
        message: `${user.name}: ${content.slice(0, 80)}`,
      },
      tx,
    );

    return created;
  });

  emitToUsers([user.id, receiverId], "message:new", message);
  return message;
};

export const editMessageService = async (user, messageId, body) => {
  assertUuid(messageId, "message id");
  const content = str(body.content, "content", {
    max: CHAT_DEFAULTS.MESSAGE_MAX_LENGTH,
  });

  const message = await prisma.chatMessage.findFirst({
    where: { id: messageId, deletedAt: null },
    select: {
      id: true,
      senderId: true,
      conversation: { select: { userOneId: true, userTwoId: true } },
    },
  });
  if (!message) throw new ApiError(404, "Message not found");
  if (message.senderId !== user.id) {
    throw new ApiError(403, "Only the sender can edit this message");
  }

  const updated = await prisma.chatMessage.update({
    where: { id: messageId },
    data: { content },
    include: messageWithSender,
  });
  emitToUsers(
    [message.conversation.userOneId, message.conversation.userTwoId],
    "message:updated",
    updated,
  );
  return updated;
};

export const deleteMessageService = async (user, messageId) => {
  assertUuid(messageId, "message id");
  const message = await prisma.chatMessage.findFirst({
    where: { id: messageId, deletedAt: null },
    select: {
      id: true,
      conversationId: true,
      senderId: true,
      conversation: { select: { userOneId: true, userTwoId: true } },
    },
  });
  if (!message) throw new ApiError(404, "Message not found");
  if (message.senderId !== user.id) {
    throw new ApiError(403, "Only the sender can delete this message");
  }

  const deletedAt = new Date();
  await prisma.chatMessage.update({
    where: { id: messageId },
    data: { deletedAt },
  });

  const result = { id: message.id, conversationId: message.conversationId, deletedAt };
  emitToUsers(
    [message.conversation.userOneId, message.conversation.userTwoId],
    "message:deleted",
    result,
  );
  return result;
};

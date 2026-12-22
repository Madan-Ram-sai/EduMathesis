import { Server } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import jwt from "jsonwebtoken";
import { prisma } from "../db/index.js";
import {
  addPresence,
  getOnlineUserIds,
  initRedis,
  removePresence,
} from "../db/redis.js";

let io = null;

const parseCookies = (header = "") =>
  Object.fromEntries(
    header
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const index = part.indexOf("=");
        if (index === -1) return [part, ""];
        const key = part.slice(0, index);
        const value = part.slice(index + 1);
        try {
          return [key, decodeURIComponent(value)];
        } catch {
          return [key, value];
        }
      }),
  );

const getToken = (socket) => {
  if (socket.handshake.auth?.token) return socket.handshake.auth.token;
  const cookies = parseCookies(socket.handshake.headers.cookie);
  return cookies.accessToken || null;
};

const userRoom = (userId) => `user:${userId}`;

export const initSocketServer = async (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CORS_ORIGIN || true,
      credentials: true,
    },
  });

  const redis = await initRedis();
  if (redis) {
    io.adapter(createAdapter(redis.publisher, redis.subscriber));
  }

  io.use(async (socket, next) => {
    try {
      const token = getToken(socket);
      if (!token) throw new Error("Missing token");
      const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
      const user = await prisma.user.findFirst({
        where: { id: decoded.id, deletedAt: null },
        select: { id: true, name: true, username: true, avatarUrl: true, role: true },
      });
      if (!user) throw new Error("User not found");
      socket.user = user;
      next();
    } catch {
      next(new Error("Unauthorized"));
    }
  });

  io.on("connection", async (socket) => {
    const userId = socket.user.id;
    socket.join(userRoom(userId));

    let becameOnline = false;
    try {
      becameOnline = await addPresence(userId, socket.id);
    } catch {
      /* presence is best-effort */
    }
    if (becameOnline) {
      io.emit("presence:update", { userId, online: true });
    }

    try {
      const userIds = await getOnlineUserIds();
      socket.emit("presence:init", { userIds });
    } catch {
      socket.emit("presence:init", { userIds: [userId] });
    }

    socket.on("typing:update", async (payload, ack) => {
      try {
        const conversationId = String(payload?.conversationId || "");
        const typing = Boolean(payload?.typing);
        if (!conversationId) return ack?.({ ok: false });

        const conversation = await prisma.conversation.findUnique({
          where: { id: conversationId },
          select: { userOneId: true, userTwoId: true },
        });
        if (
          !conversation ||
          (conversation.userOneId !== userId && conversation.userTwoId !== userId)
        ) {
          return ack?.({ ok: false });
        }

        const otherUserId =
          conversation.userOneId === userId
            ? conversation.userTwoId
            : conversation.userOneId;
        io.to(userRoom(otherUserId)).emit("typing:update", {
          conversationId,
          userId,
          name: socket.user.name,
          typing,
        });
        return ack?.({ ok: true });
      } catch {
        return ack?.({ ok: false });
      }
    });

    socket.on("disconnect", async () => {
      try {
        const becameOffline = await removePresence(userId, socket.id);
        if (becameOffline) {
          io.emit("presence:update", { userId, online: false });
        }
      } catch {
        /* presence is best-effort */
      }
    });
  });

  return io;
};

export const getIO = () => io;

export const emitToUser = (userId, event, payload) => {
  if (!io || !userId) return;
  io.to(userRoom(userId)).emit(event, payload);
};

export const emitToUsers = (userIds, event, payload) => {
  for (const userId of new Set((userIds || []).filter(Boolean))) {
    emitToUser(userId, event, payload);
  }
};

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import {
  listChatRequests,
  listConversations,
  markConversationRead as markConversationReadApi,
  respondToChatRequest,
  sendChatRequest,
} from "../api/chats";
import { msg } from "../api/http";
import { useAuth } from "./AuthContext";
import ChatContext from "./chat-context";
import { useNotifications } from "./useNotifications";
import { getConversationActivity } from "../utils/chat";

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ||
  (import.meta.env.VITE_API_URL || "http://localhost:8000/api/v1").replace(/\/api\/v1\/?$/, "");

const sortConversations = (rows) =>
  [...rows].sort((first, second) => {
    const firstAt = new Date(getConversationActivity(first) || 0).getTime();
    const secondAt = new Date(getConversationActivity(second) || 0).getTime();
    return secondAt - firstAt;
  });

export function ChatProvider({ children }) {
  const { user } = useAuth();
  return (
    <ChatSession key={user?.id || "guest"} user={user}>
      {children}
    </ChatSession>
  );
}

function ChatSession({ user, children }) {
  const { refreshUnreadCount } = useNotifications();
  const userId = user?.id;

  const [conversations, setConversations] = useState([]);
  const [conversationsLoading, setConversationsLoading] = useState(false);
  const [conversationsLoaded, setConversationsLoaded] = useState(false);
  const [conversationsError, setConversationsError] = useState("");

  const [receivedRequests, setReceivedRequests] = useState([]);
  const [sentRequests, setSentRequests] = useState([]);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [requestsLoaded, setRequestsLoaded] = useState(false);
  const [requestsError, setRequestsError] = useState("");

  const [onlineUserIds, setOnlineUserIds] = useState(() => new Set());
  const [typingByConversation, setTypingByConversation] = useState({});
  const [connected, setConnected] = useState(false);

  const socketRef = useRef(null);
  const activeConversationRef = useRef(null);
  const conversationsRef = useRef(conversations);
  const listenersRef = useRef(new Map());
  const typingTimeoutsRef = useRef(new Map());

  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  const emitLocal = useCallback((event, payload) => {
    const handlers = listenersRef.current.get(event);
    if (!handlers) return;
    for (const handler of [...handlers]) {
      try {
        handler(payload);
      } catch {
        /* a listener should never break the socket loop */
      }
    }
  }, []);

  const subscribe = useCallback((event, handler) => {
    let handlers = listenersRef.current.get(event);
    if (!handlers) {
      handlers = new Set();
      listenersRef.current.set(event, handlers);
    }
    handlers.add(handler);
    return () => {
      handlers.delete(handler);
      if (handlers.size === 0) listenersRef.current.delete(event);
    };
  }, []);

  const clearTypingFor = useCallback((conversationId) => {
    const timeout = typingTimeoutsRef.current.get(conversationId);
    if (timeout) {
      clearTimeout(timeout);
      typingTimeoutsRef.current.delete(conversationId);
    }
    setTypingByConversation((current) => {
      if (!current[conversationId]) return current;
      const next = { ...current };
      delete next[conversationId];
      return next;
    });
  }, []);

  const refreshConversations = useCallback(async () => {
    if (!userId) return [];
    setConversationsLoading(true);
    try {
      const rows = await listConversations();
      const sorted = sortConversations(rows);
      setConversations(sorted);
      setConversationsError("");
      return sorted;
    } catch (error) {
      setConversationsError(msg(error));
      throw error;
    } finally {
      setConversationsLoading(false);
      setConversationsLoaded(true);
    }
  }, [userId]);

  const refreshRequests = useCallback(async () => {
    if (!userId) return;
    setRequestsLoading(true);
    try {
      const [received, sent] = await Promise.all([
        listChatRequests({ type: "received", limit: 50 }),
        listChatRequests({ type: "sent", limit: 50 }),
      ]);
      setReceivedRequests(received.items ?? []);
      setSentRequests(sent.items ?? []);
      setRequestsError("");
    } catch (error) {
      setRequestsError(msg(error));
      throw error;
    } finally {
      setRequestsLoading(false);
      setRequestsLoaded(true);
    }
  }, [userId]);

  const markConversationRead = useCallback(
    async (conversationId) => {
      if (!conversationId || !userId) return;
      setConversations((current) =>
        current.map((conversation) =>
          conversation.id === conversationId && conversation.unreadCount
            ? { ...conversation, unreadCount: 0 }
            : conversation,
        ),
      );
      try {
        await markConversationReadApi(conversationId);
        refreshUnreadCount().catch(() => {});
      } catch {
        refreshConversations().catch(() => {});
      }
    },
    [refreshConversations, refreshUnreadCount, userId],
  );

  const setActiveConversation = useCallback((conversationId) => {
    activeConversationRef.current = conversationId || null;
  }, []);

  const sendTyping = useCallback((conversationId, typing) => {
    const socket = socketRef.current;
    if (!conversationId || !socket?.connected) return;
    socket.emit("typing:update", { conversationId, typing: Boolean(typing) });
  }, []);

  const sendRequest = useCallback(async (receiverId) => {
    const request = await sendChatRequest(receiverId);
    setSentRequests((current) =>
      current.some((item) => item.id === request.id) ? current : [request, ...current],
    );
    return request;
  }, []);

  const respondRequest = useCallback(
    async (requestId, status) => {
      const result = await respondToChatRequest(requestId, status);
      const { request, conversation } = result;

      setReceivedRequests((current) =>
        current.map((item) => (item.id === request.id ? request : item)),
      );
      setSentRequests((current) =>
        current.map((item) => (item.id === request.id ? request : item)),
      );

      if (conversation) {
        const otherUser = request.receiverId === userId ? request.sender : request.receiver;
        setConversations((current) => {
          if (current.some((item) => item.id === conversation.id)) return current;
          return sortConversations([
            {
              ...conversation,
              otherUser,
              lastMessage: null,
              lastMessageAt: null,
              unreadCount: 0,
            },
            ...current,
          ]);
        });
        refreshConversations().catch(() => {});
      }

      refreshUnreadCount().catch(() => {});
      return result;
    },
    [refreshConversations, refreshUnreadCount, userId],
  );

  useEffect(() => {
    if (!userId) return undefined;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      refreshConversations().catch(() => {});
      refreshRequests().catch(() => {});
    });
    return () => {
      active = false;
    };
  }, [refreshConversations, refreshRequests, userId]);

  useEffect(() => {
    if (!userId) return undefined;

    const socket = io(SOCKET_URL, {
      withCredentials: true,
      transports: ["websocket", "polling"],
    });
    socketRef.current = socket;

    const onConnect = () => {
      setConnected(true);
      refreshConversations().catch(() => {});
      refreshRequests().catch(() => {});
    };
    const onDisconnect = () => setConnected(false);
    const onConnectError = () => setConnected(false);

    const onPresenceInit = (payload) => {
      setOnlineUserIds(new Set(payload?.userIds ?? []));
    };
    const onPresenceUpdate = (payload) => {
      if (!payload?.userId) return;
      setOnlineUserIds((current) => {
        const next = new Set(current);
        if (payload.online) next.add(payload.userId);
        else next.delete(payload.userId);
        return next;
      });
    };

    const onTypingUpdate = (payload) => {
      if (!payload?.conversationId || payload.userId === userId) return;
      const conversationId = payload.conversationId;
      const existingTimeout = typingTimeoutsRef.current.get(conversationId);
      if (existingTimeout) clearTimeout(existingTimeout);
      typingTimeoutsRef.current.delete(conversationId);

      if (!payload.typing) {
        setTypingByConversation((current) => {
          if (!current[conversationId]) return current;
          const next = { ...current };
          delete next[conversationId];
          return next;
        });
        return;
      }

      setTypingByConversation((current) => ({
        ...current,
        [conversationId]: { userId: payload.userId, name: payload.name },
      }));
      const timeout = setTimeout(() => {
        typingTimeoutsRef.current.delete(conversationId);
        setTypingByConversation((current) => {
          if (!current[conversationId]) return current;
          const next = { ...current };
          delete next[conversationId];
          return next;
        });
      }, 4500);
      typingTimeoutsRef.current.set(conversationId, timeout);
    };

    const onNewRequest = (request) => {
      if (!request) return;
      if (request.receiverId === userId) {
        setReceivedRequests((current) =>
          current.some((item) => item.id === request.id) ? current : [request, ...current],
        );
        refreshUnreadCount().catch(() => {});
      }
      emitLocal("chat:request:new", request);
    };

    const onRequestUpdated = (payload) => {
      const request = payload?.request;
      if (!request) return;
      setReceivedRequests((current) =>
        current.map((item) => (item.id === request.id ? request : item)),
      );
      setSentRequests((current) =>
        current.map((item) => (item.id === request.id ? request : item)),
      );
      if (payload.conversation) refreshConversations().catch(() => {});
      if (request.receiverId === userId) refreshUnreadCount().catch(() => {});
      emitLocal("chat:request:updated", payload);
    };

    const onNewMessage = (message) => {
      if (!message?.conversationId) return;
      const mine = message.senderId === userId;
      const active =
        activeConversationRef.current === message.conversationId &&
        typeof document !== "undefined" &&
        document.visibilityState === "visible";

      clearTypingFor(message.conversationId);

      const exists = conversationsRef.current.some(
        (conversation) => conversation.id === message.conversationId,
      );
      if (!exists) {
        refreshConversations().catch(() => {});
      } else {
        setConversations((current) => {
          const target = current.find(
            (conversation) => conversation.id === message.conversationId,
          );
          if (!target) return current;
          const updated = {
            ...target,
            lastMessage: message,
            lastMessageAt: message.createdAt,
            updatedAt: message.createdAt,
            unreadCount:
              mine || active ? target.unreadCount : (target.unreadCount ?? 0) + 1,
          };
          return [updated, ...current.filter((item) => item.id !== message.conversationId)];
        });
      }

      if (!mine) {
        if (active) markConversationRead(message.conversationId);
        else refreshUnreadCount().catch(() => {});
      }

      emitLocal("message:new", message);
    };

    const onMessageUpdated = (message) => {
      if (!message?.conversationId) return;
      const target = conversationsRef.current.find(
        (conversation) => conversation.id === message.conversationId,
      );
      if (target?.lastMessage?.id === message.id) {
        setConversations((current) =>
          current.map((conversation) =>
            conversation.id === message.conversationId &&
            conversation.lastMessage?.id === message.id
              ? { ...conversation, lastMessage: message }
              : conversation,
          ),
        );
      }
      emitLocal("message:updated", message);
    };

    const onMessageDeleted = (payload) => {
      if (!payload?.conversationId) return;
      const target = conversationsRef.current.find(
        (conversation) => conversation.id === payload.conversationId,
      );
      if (target?.lastMessage?.id === payload.id) {
        setConversations((current) =>
          current.map((conversation) =>
            conversation.id === payload.conversationId &&
            conversation.lastMessage?.id === payload.id
              ? { ...conversation, lastMessage: null, lastMessageAt: null }
              : conversation,
          ),
        );
        refreshConversations().catch(() => {});
      }
      emitLocal("message:deleted", payload);
    };

    const onConversationRead = (payload) => {
      if (!payload?.conversationId) return;
      if (payload.readerId === userId) {
        setConversations((current) =>
          current.map((conversation) =>
            conversation.id === payload.conversationId
              ? { ...conversation, unreadCount: 0 }
              : conversation,
          ),
        );
        refreshUnreadCount().catch(() => {});
      }
      emitLocal("conversation:read", payload);
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);
    socket.on("presence:init", onPresenceInit);
    socket.on("presence:update", onPresenceUpdate);
    socket.on("typing:update", onTypingUpdate);
    socket.on("chat:request:new", onNewRequest);
    socket.on("chat:request:updated", onRequestUpdated);
    socket.on("message:new", onNewMessage);
    socket.on("message:updated", onMessageUpdated);
    socket.on("message:deleted", onMessageDeleted);
    socket.on("conversation:read", onConversationRead);

    const typingTimeouts = typingTimeoutsRef.current;
    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      if (socketRef.current === socket) socketRef.current = null;
      setConnected(false);
      setOnlineUserIds(new Set());
      for (const timeout of typingTimeouts.values()) clearTimeout(timeout);
      typingTimeouts.clear();
      setTypingByConversation({});
    };
  }, [
    clearTypingFor,
    emitLocal,
    markConversationRead,
    refreshConversations,
    refreshRequests,
    refreshUnreadCount,
    userId,
  ]);

  const isOnline = useCallback((id) => onlineUserIds.has(id), [onlineUserIds]);

  const pendingRequestCount = useMemo(
    () => receivedRequests.filter((request) => request.status === "pending").length,
    [receivedRequests],
  );
  const unreadConversationCount = useMemo(
    () => conversations.reduce((sum, conversation) => sum + (conversation.unreadCount ?? 0), 0),
    [conversations],
  );

  const value = useMemo(
    () => ({
      socketUrl: SOCKET_URL,
      connected,
      conversations,
      conversationsLoading,
      conversationsLoaded,
      conversationsError,
      receivedRequests,
      sentRequests,
      requestsLoading,
      requestsLoaded,
      requestsError,
      onlineUserIds,
      onlineCount: onlineUserIds.size,
      typingByConversation,
      pendingRequestCount,
      unreadConversationCount,
      attentionCount: unreadConversationCount + pendingRequestCount,
      isOnline,
      subscribe,
      refreshConversations,
      refreshRequests,
      markConversationRead,
      setActiveConversation,
      sendTyping,
      sendRequest,
      respondRequest,
    }),
    [
      connected,
      conversations,
      conversationsError,
      conversationsLoaded,
      conversationsLoading,
      isOnline,
      markConversationRead,
      onlineUserIds,
      pendingRequestCount,
      receivedRequests,
      refreshConversations,
      refreshRequests,
      requestsError,
      requestsLoaded,
      requestsLoading,
      respondRequest,
      sendRequest,
      sendTyping,
      sentRequests,
      setActiveConversation,
      subscribe,
      typingByConversation,
      unreadConversationCount,
    ],
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

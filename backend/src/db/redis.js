import Redis from "ioredis";

const REDIS_URL = process.env.REDIS_URL || "redis://127.0.0.1:6379";
const PRESENCE_PREFIX = "chat:presence:";

let commandClient = null;
let publisher = null;
let subscriber = null;
let ready = false;

// Fallback presence when Redis is unavailable (single-process dev mode).
const memoryPresence = new Map();

const createClient = () => {
  const client = new Redis(REDIS_URL, {
    lazyConnect: true,
    connectTimeout: 1200,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    retryStrategy: (times) => (times > 1 ? null : 250),
  });
  client.on("error", () => {});
  return client;
};

export const initRedis = async () => {
  if (ready) return { command: commandClient, publisher, subscriber };

  const clients = [createClient(), createClient(), createClient()];
  try {
    await Promise.race([
      Promise.all(clients.map((client) => client.connect())),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("connection timeout")), 2500),
      ),
    ]);
    await Promise.all(clients.map((client) => client.ping()));
    [commandClient, publisher, subscriber] = clients;
    ready = true;
    console.log("⚡ Redis connected");
    return { command: commandClient, publisher, subscriber };
  } catch (error) {
    ready = false;
    for (const client of clients) {
      try {
        client.disconnect();
      } catch {
        /* already closed */
      }
    }
    console.warn(
      `Redis unavailable (${error.message}). Chat will use in-memory presence and a single-node socket adapter.`,
    );
    return null;
  }
};

export const isRedisReady = () => ready;

const presenceKey = (userId) => `${PRESENCE_PREFIX}${userId}`;

export const addPresence = async (userId, socketId) => {
  if (ready && commandClient) {
    try {
      const key = presenceKey(userId);
      await commandClient.sadd(key, socketId);
      await commandClient.expire(key, 86400);
      const count = await commandClient.scard(key);
      return count === 1;
    } catch {
      /* fall through to memory */
    }
  }
  let sockets = memoryPresence.get(userId);
  if (!sockets) {
    sockets = new Set();
    memoryPresence.set(userId, sockets);
  }
  sockets.add(socketId);
  return sockets.size === 1;
};

export const removePresence = async (userId, socketId) => {
  if (ready && commandClient) {
    try {
      const key = presenceKey(userId);
      await commandClient.srem(key, socketId);
      const count = await commandClient.scard(key);
      if (count === 0) await commandClient.del(key);
      return count === 0;
    } catch {
      /* fall through to memory */
    }
  }
  const sockets = memoryPresence.get(userId);
  if (!sockets) return true;
  sockets.delete(socketId);
  if (sockets.size === 0) {
    memoryPresence.delete(userId);
    return true;
  }
  return false;
};

export const getOnlineUserIds = async () => {
  if (ready && commandClient) {
    try {
      const ids = [];
      let cursor = "0";
      do {
        const [nextCursor, keys] = await commandClient.scan(
          cursor,
          "MATCH",
          `${PRESENCE_PREFIX}*`,
          "COUNT",
          200,
        );
        for (const key of keys) ids.push(key.slice(PRESENCE_PREFIX.length));
        cursor = nextCursor;
      } while (cursor !== "0");
      return ids;
    } catch {
      /* fall through to memory */
    }
  }
  return [...memoryPresence.keys()];
};

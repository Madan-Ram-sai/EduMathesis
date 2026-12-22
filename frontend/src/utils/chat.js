const startOfDay = (value) => {
  const date = new Date(value);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
};

export const isSameChatDay = (first, second) =>
  startOfDay(first) === startOfDay(second);

export const formatChatTime = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
};

export const formatChatListTime = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const dayDiff = Math.round((startOfDay(now) - startOfDay(date)) / 86400000);
  if (dayDiff === 0) return formatChatTime(date);
  if (dayDiff === 1) return "Yesterday";
  if (date.getFullYear() === now.getFullYear()) {
    return date.toLocaleDateString([], { month: "short", day: "numeric" });
  }
  return date.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
};

export const formatChatDay = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const today = new Date();
  const dayDiff = Math.round((startOfDay(today) - startOfDay(date)) / 86400000);
  if (dayDiff === 0) return "Today";
  if (dayDiff === 1) return "Yesterday";
  if (date.getFullYear() === today.getFullYear()) {
    return date.toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" });
  }
  return date.toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

export const isEditedMessage = (message) => {
  if (!message?.updatedAt || !message?.createdAt) return false;
  return new Date(message.updatedAt).getTime() - new Date(message.createdAt).getTime() > 1500;
};

export const previewText = (value = "") => String(value).replace(/\s+/g, " ").trim();

export const compareMessages = (first, second) => {
  const byTime = new Date(first.createdAt).getTime() - new Date(second.createdAt).getTime();
  if (byTime !== 0) return byTime;
  return String(first.id).localeCompare(String(second.id));
};

export const mergeMessage = (messages, incoming) => {
  const next = messages.some((message) => message.id === incoming.id)
    ? messages.map((message) => (message.id === incoming.id ? incoming : message))
    : [...messages, incoming];
  return next.sort(compareMessages);
};

export const mergeOlderMessages = (messages, older) => {
  const byId = new Map(messages.map((message) => [message.id, message]));
  for (const message of older || []) byId.set(message.id, message);
  return [...byId.values()].sort(compareMessages);
};

export const getConversationActivity = (conversation) =>
  conversation?.lastMessageAt || conversation?.lastMessage?.createdAt || conversation?.updatedAt;

export const roleLabel = (role) =>
  role ? role.charAt(0).toUpperCase() + role.slice(1) : "Learner";

export const URL_PATTERN = /(https?:\/\/[^\s<]+)/i;

/** Split text around bare URLs while keeping punctuation outside the link. */
export const splitLinkParts = (text = "") => {
  const parts = [];
  const pattern = /(https?:\/\/[^\s<]+)/gi;
  let lastIndex = 0;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: "text", value: text.slice(lastIndex, match.index) });
    }
    let url = match[0];
    let trailing = "";
    while (/[),.!?;:'"]$/.test(url)) {
      trailing = url.slice(-1) + trailing;
      url = url.slice(0, -1);
    }
    if (url.length > 8) {
      parts.push({ type: "link", value: url });
      if (trailing) parts.push({ type: "text", value: trailing });
    } else {
      parts.push({ type: "text", value: match[0] });
    }
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) parts.push({ type: "text", value: text.slice(lastIndex) });
  return parts;
};

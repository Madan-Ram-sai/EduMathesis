import {
  CheckCheck,
  CircleHelp,
  FileText,
  GraduationCap,
  MessageCircle,
  MessagesSquare,
  UserPlus,
  Video,
} from "lucide-react";

export const EMPTY_CATEGORY_COUNTS = {
  requests: 0,
  chats: 0,
  community: 0,
};

export const NOTIFICATION_CATEGORIES = [
  {
    id: "requests",
    label: "Requests",
    emptyTitle: "No request notifications",
    emptyBody: "Friend requests and teacher request updates will show up here.",
  },
  {
    id: "chats",
    label: "Chats",
    emptyTitle: "No chat messages yet",
    emptyBody: "Messages and replies from your friends will show up here.",
  },
  {
    id: "community",
    label: "Community",
    emptyTitle: "No community updates",
    emptyBody: "New assignments, posts, videos, and comments will show up here.",
  },
];

const REQUEST_TYPES = new Set([
  "chat_request",
  "friend_request",
  "teacher_approved",
  "teacher_rejected",
  "teacher_request",
]);

const REQUEST_REF_TYPES = new Set([
  "chat_request",
  "friend_request",
  "teacher_request",
]);

const CHAT_TYPES = new Set([
  "chat_message",
  "new_message",
  "direct_message",
  "message",
]);

const CHAT_REF_TYPES = new Set([
  "chat_message",
  "conversation",
  "message",
]);

export function getNotificationCategory(notification) {
  const type = notification?.type ?? "";
  const refType = notification?.refType ?? "";
  if (REQUEST_TYPES.has(type) || REQUEST_REF_TYPES.has(refType)) {
    return "requests";
  }
  if (CHAT_TYPES.has(type) || CHAT_REF_TYPES.has(refType)) {
    return "chats";
  }
  return "community";
}

export const NOTIFICATION_TYPE_DETAILS = {
  new_assignment: { label: "New assignment", icon: CheckCheck, tint: "sky" },
  assignment_submitted: { label: "Assignment submitted", icon: FileText, tint: "lilac" },
  assignment_graded: { label: "Assignment graded", icon: CheckCheck, tint: "mint" },
  new_video: { label: "New video", icon: Video, tint: "mint" },
  new_note: { label: "New lesson note", icon: FileText, tint: "coral" },
  new_post: { label: "New post", icon: FileText, tint: "sky" },
  doubt_reply: { label: "Comment reply", icon: MessageCircle, tint: "lilac" },
  comment: { label: "New comment", icon: MessageCircle, tint: "lilac" },
  chat_request: { label: "Friend request", icon: UserPlus, tint: "rose" },
  friend_request: { label: "Friend request", icon: UserPlus, tint: "rose" },
  chat_message: { label: "New message", icon: MessagesSquare, tint: "sky" },
  new_message: { label: "New message", icon: MessagesSquare, tint: "sky" },
  teacher_approved: { label: "Teacher request approved", icon: GraduationCap, tint: "mint" },
  teacher_rejected: { label: "Teacher request update", icon: GraduationCap, tint: "coral" },
};

export function getNotificationDetails(type) {
  return (
    NOTIFICATION_TYPE_DETAILS[type] ?? {
      label: "Notification",
      icon: CircleHelp,
      tint: "sky",
    }
  );
}

export function getNotificationDestination(notification) {
  if (!notification) return null;
  if (notification.refType === "teacher_request") return "/become-teacher";
  if (notification.refType === "conversation") return `/chats?c=${notification.refId}`;
  if (notification.refType === "chat_request") return "/chats?panel=requests";
  if (["video", "post", "note", "content"].includes(notification.refType)) {
    return `/content/${notification.refId}`;
  }
  if (notification.communityId) return `/communities/${notification.communityId}`;
  if (notification.refType === "assignment") {
    return `/content/${notification.refId}`;
  }
  if (notification.refType === "community") {
    return `/communities/${notification.refId}`;
  }
  return null;
}

export function getNotificationMuteTarget(notification) {
  if (!notification) return null;
  if (["video", "post", "note", "assignment", "content"].includes(notification.refType)) {
    return { kind: "content", id: notification.refId, label: notification.refType };
  }
  if (notification.communityId || notification.refType === "community") {
    return {
      kind: "community",
      id: notification.communityId || notification.refId,
      label: "community",
    };
  }
  return null;
}

export function formatNotificationTime(value, { compact = false } = {}) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return compact ? "now" : "Just now";
  if (seconds < 3600) {
    const mins = Math.floor(seconds / 60);
    return compact ? `${mins}m` : `${mins}m ago`;
  }
  if (seconds < 86400) {
    const hours = Math.floor(seconds / 3600);
    return compact ? `${hours}h` : `${hours}h ago`;
  }

  const days = Math.floor(seconds / 86400);
  if (compact) {
    if (days < 30) return `${days}d`;
    return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

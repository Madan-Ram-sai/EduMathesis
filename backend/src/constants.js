export const DB_NAME = "edumathesis";

export const NOTIFICATION_DEFAULTS = {
  LIMIT: 20,
  MAX_LIMIT: 100,
};

export const NOTIFICATION_TYPES = {
  NEW_ASSIGNMENT: "new_assignment",
  NEW_POST: "new_post",
  NEW_VIDEO: "new_video",
  DOUBT_REPLY: "doubt_reply",
  CHAT_REQUEST: "chat_request",
  TEACHER_APPROVED: "teacher_approved",
  TEACHER_REJECTED: "teacher_rejected",
};

export const NOTIFICATION_CATEGORY_TYPES = {
  requests: [
    NOTIFICATION_TYPES.CHAT_REQUEST,
    NOTIFICATION_TYPES.TEACHER_APPROVED,
    NOTIFICATION_TYPES.TEACHER_REJECTED,
  ],
  chats: [],
  community: [
    NOTIFICATION_TYPES.NEW_ASSIGNMENT,
    NOTIFICATION_TYPES.NEW_POST,
    NOTIFICATION_TYPES.NEW_VIDEO,
    NOTIFICATION_TYPES.DOUBT_REPLY,
  ],
};

export const NOTIFICATION_REF_TYPES = { // which table the notification need to be searched in
  POST: "post",
  COMMENT: "comment",
  COMMUNITY: "community",
  ASSIGNMENT: "assignment",
  CHAT_REQUEST: "chat_request",
  TEACHER_REQUEST: "teacher_request",
  VIDEO: "video",
};
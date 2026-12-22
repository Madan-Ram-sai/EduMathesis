export const DB_NAME = "edumathesis";

export const NOTIFICATION_DEFAULTS = {
  LIMIT: 20,
  MAX_LIMIT: 100,
};

export const CHAT_DEFAULTS = {
  MESSAGE_LIMIT: 30,
  MAX_MESSAGE_LIMIT: 50,
  MESSAGE_MAX_LENGTH: 4000,
};

export const NOTIFICATION_TYPES = {
  NEW_ASSIGNMENT: "new_assignment",
  NEW_POST: "new_post",
  NEW_VIDEO: "new_video",
  NEW_NOTE: "new_note",
  DOUBT_REPLY: "doubt_reply",
  CHAT_REQUEST: "chat_request",
  CHAT_MESSAGE: "chat_message",
  TEACHER_APPROVED: "teacher_approved",
  TEACHER_REJECTED: "teacher_rejected",
  ASSIGNMENT_SUBMITTED: "assignment_submitted",
  ASSIGNMENT_GRADED: "assignment_graded",
};

export const NOTIFICATION_CATEGORY_TYPES = {
  requests: [
    NOTIFICATION_TYPES.CHAT_REQUEST,
    NOTIFICATION_TYPES.TEACHER_APPROVED,
    NOTIFICATION_TYPES.TEACHER_REJECTED,
  ],
  chats: [NOTIFICATION_TYPES.CHAT_MESSAGE],
  community: [
    NOTIFICATION_TYPES.NEW_ASSIGNMENT,
    NOTIFICATION_TYPES.NEW_POST,
    NOTIFICATION_TYPES.NEW_VIDEO,
    NOTIFICATION_TYPES.NEW_NOTE,
    NOTIFICATION_TYPES.DOUBT_REPLY,
    NOTIFICATION_TYPES.ASSIGNMENT_SUBMITTED,
    NOTIFICATION_TYPES.ASSIGNMENT_GRADED,
  ],
};

export const NOTIFICATION_REF_TYPES = { // which table the notification need to be searched in
  POST: "post",
  COMMENT: "comment",
  COMMUNITY: "community",
  ASSIGNMENT: "assignment",
  CHAT_REQUEST: "chat_request",
  CONVERSATION: "conversation",
  TEACHER_REQUEST: "teacher_request",
  VIDEO: "video",
  NOTE: "note",
  CONTENT: "content",
};

// refTypes whose refId maps directly to contents.id (including assignment, which is a Content subtype)
export const NOTIFICATION_CONTENT_REF_TYPES = [
  NOTIFICATION_REF_TYPES.VIDEO,
  NOTIFICATION_REF_TYPES.NOTE,
  NOTIFICATION_REF_TYPES.POST,
  NOTIFICATION_REF_TYPES.ASSIGNMENT,
  NOTIFICATION_REF_TYPES.CONTENT,
];

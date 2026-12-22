import { prisma } from "../db/index.js";
import { ApiError } from "../utils/ApiError.js";
import { assertUuid } from "../utils/validate.js";

// The one membership/role rule used by content, comments, assignments and mutes:
// Members and admins pass. Teacher authorization comes from the global user role.
export const communityAccessService = async (user, communityId) => {
  const membership = await prisma.communityMember.findFirst({ where: { userId: user.id, communityId } });
  
  //A normal student or teacher must belong to the community or the user is an admin, if not you cant access  therfore
  if (!membership && user.role !== "admin") throw new ApiError(403, "You are not a member of this community");
  return {
    membership,
    isTeacher: user.role === "admin" || user.role === "teacher",
  };
};

// Loads a live content item (not deleted, community not deleted) and checks access.
export const getContentAccessService = async (user, contentId, { type, include } = {}) => {
  assertUuid(contentId, "content id");
  const content = await prisma.content.findFirst({
    where: {
      id: contentId,
      deletedAt: null,
      community: { deletedAt: null },
      ...(type ? { contentType: type } : {}),
    },
    ...(include ? { include } : {}),
  });
  if (!content) throw new ApiError(404, "Content not found");
  return { content, ...(await communityAccessService(user, content.communityId)) };
};

// A conversation is private to its two participants.
export const conversationAccessService = async (user, conversationId, { include } = {}) => {
  assertUuid(conversationId, "conversation id");
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    ...(include ? { include } : {}),
  });
  if (!conversation) throw new ApiError(404, "Conversation not found");
  if (conversation.userOneId !== user.id && conversation.userTwoId !== user.id) {
    throw new ApiError(403, "You are not a participant in this conversation");
  }
  return conversation;
};

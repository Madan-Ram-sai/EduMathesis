import { prisma } from "../db/index.js";
import { ApiError } from "../utils/ApiError.js";
import { assertUuid, int, str } from "../utils/validate.js";
import { getContentAccessService } from "./access.service.js";
import { authorSelect } from "./content.service.js";
import { createNotificationService } from "./notifications.services.js";
import { cursorOrder, cursorWhere, pageOf } from "../utils/cursor.js";


// Queries live here directly (no repository), as agreed for this module.
const withAuthor = { user: { select: authorSelect } };
const shape = ({ user, ...c }) => ({ ...c, author: user });

// Threads are one level deep: replying to a reply joins the same thread.
export const addCommentService = async (user, contentId, body) => {
  const { content } = await getContentAccessService(user, contentId);
  const text = str(body.content, "content", { max: 2000 });

  let replyTo = null;
  if (body.parentId) {
    assertUuid(body.parentId, "parentId");
    replyTo = await prisma.comment.findFirst({ where: { id: body.parentId, contentId, deletedAt: null } });
    if (!replyTo) throw new ApiError(404, "Parent comment not found on this content");
  }

  return prisma.$transaction(async (tx) => {
    const comment = await tx.comment.create({
      data: { userId: user.id, contentId, body: text, parentCommentId: replyTo ? (replyTo.parentCommentId ?? replyTo.id) : null },
      include: withAuthor,
    });
    // reply -> author of the comment replied to; top-level -> author of the content
    const recipientId = replyTo ? replyTo.userId : content.createdBy;
    if (recipientId !== user.id) {
      await createNotificationService(
        {
          userId: recipientId,
          type: "doubt_reply",
          refType: content.contentType,
          refId: content.id,
          communityId: content.communityId,
          message: replyTo ? `${user.name} replied to your comment` : `${user.name} commented on your ${content.contentType}`,
        },
        tx,
      );
    }
    return shape(comment);
  });
};



// Newest threads first (cursor), replies oldest first.
export const listCommentsService = async (user, contentId, { cursor, limit }) => {
  await getContentAccessService(user, contentId);
  const take = int(limit, "limit", { min: 1, max: 50, def: 20 });
  const rows = await prisma.comment.findMany({
    where: { contentId, parentCommentId: null, deletedAt: null, ...cursorWhere(cursor) },
    orderBy: cursorOrder,
    take: take + 1,
    include: withAuthor,
  });
  const { items, nextCursor } = pageOf(rows, take);
  const replies = items.length
    ? await prisma.comment.findMany({
        where: { parentCommentId: { in: items.map((c) => c.id) }, deletedAt: null },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        include: withAuthor,
      })
    : [];
  return {
    items: items.map((c) => ({ ...shape(c), replies: replies.filter((r) => r.parentCommentId === c.id).map(shape) })),
    nextCursor,
  };
};

const findLive = async (id) => {
  assertUuid(id, "comment id");
  const comment = await prisma.comment.findFirst({ where: { id, deletedAt: null } });
  if (!comment) throw new ApiError(404, "Comment not found");
  return comment;
};


// Author only.
export const editCommentService = async (user, id, body) => {
  const comment = await findLive(id);
  if (comment.userId !== user.id) throw new ApiError(403, "Only the author can edit this comment");
  await getContentAccessService(user, comment.contentId);
  const text = str(body.content, "content", { max: 2000 });
  return shape(await prisma.comment.update({
    where: { id },
    data: { body: text, editedAt: new Date() },
    include: withAuthor,
  }));
};

// Author, a teacher of that community, or an admin. A thread starter takes its replies with it.
export const deleteCommentService = async (user, id) => {
  const comment = await findLive(id);
  if (comment.userId !== user.id) {
    const { isTeacherHere } = await getContentAccessService(user, comment.contentId);
    if (!isTeacherHere) throw new ApiError(403, "You can't delete this comment");
  }
  const { count } = await prisma.comment.updateMany({
    where: { OR: [{ id }, { parentCommentId: id }], deletedAt: null },
    data: { deletedAt: new Date(), deletedById: user.id },
  });
  return { deletedComments: count };
};

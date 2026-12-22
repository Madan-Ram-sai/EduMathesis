import { ApiError } from "../utils/ApiError.js";
import { int } from "../utils/validate.js";
import { prisma } from "../db/index.js";
import { cursorOrder, cursorWhere, pageOf } from "../utils/cursor.js";
import { getContentAccessService } from "./access.service.js";

const CONTENT_TYPES = ["video", "post", "assignment", "note"];
export const authorSelect = {
  id: true,
  name: true,
  username: true,
  avatarUrl: true,
  role: true,
};

export const details = (userId) => ({
  creator: { select: authorSelect },
  video: true,
  post: true,
  note: true,
  _count: { select: { comments: { where: { deletedAt: null } } } },
  assignment: {
    include: {
      submissions: { where: { studentId: userId } },
      _count: { select: { submissions: true } },
    },
  },
});

export const shape = ({ creator, video, post, assignment, note, _count, ...content }) => {
  let subtype = video ?? post ?? note;
  if (assignment) {
    const { submissions, _count, ...assignmentData } = assignment;
    subtype = {
      ...assignmentData,
      submissionCount: _count.submissions,
      mySubmission: submissions[0] ?? null,
    };
  }
  return {
    id: content.id,
    type: content.contentType,
    communityId: content.communityId,
    lessonId: content.lessonId,
    position: content.position,
    createdAt: content.createdAt,
    commentCount: _count?.comments ?? 0,
    author: creator,
    ...subtype,
  };
};

export const listFeedService = async (user, communityId, { type, cursor, limit }) => {
  if (type && !CONTENT_TYPES.includes(type)) {
    throw new ApiError(400, `type must be one of ${CONTENT_TYPES.join(", ")}`);
  }
  const take = int(limit, "limit", { min: 1, max: 50, def: 20 });
  const rows = await prisma.content.findMany({
    where: {
      communityId,
      deletedAt: null,
      ...(type ? { contentType: type } : {}),
      ...cursorWhere(cursor),
    },
    orderBy: cursorOrder,
    take: take + 1,
    include: details(user.id),
  });
  const { items, nextCursor } = pageOf(rows, take);
  return { items: items.map(shape), nextCursor };
};

export const getContentService = async (user, id) => {
  const { content } = await getContentAccessService(user, id, {
    include: details(user.id),
  });
  return shape(content);
};

export const deleteContentService = async (user, id) => {
  const { content } = await getContentAccessService(user, id);
  if (content.createdBy !== user.id && user.role !== "admin") {
    throw new ApiError(403, "Only the uploader or an admin can delete this");
  }
  return prisma.$transaction(async (tx) => {
    const deletedAt = new Date();
    await tx.content.update({ where: { id }, data: { deletedAt } });
    const { count } = await tx.comment.updateMany({
      where: { contentId: id, deletedAt: null },
      data: { deletedAt, deletedById: user.id },
    });
    return { deletedComments: count };
  });
};

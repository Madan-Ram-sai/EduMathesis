import { prisma } from "../db/index.js";
import { ApiError } from "../utils/ApiError.js";
import { str } from "../utils/validate.js";
import { notifyCommunityMembersService } from "./notifications.services.js";

const POST_TYPES = ["announcement", "doubt", "general"];

export const createPostService = async (user, community, isTeacher, body) => {
  const type = body.type ?? "general";
  if (!POST_TYPES.includes(type)) {
    throw new ApiError(400, `type must be one of ${POST_TYPES.join(", ")}`);
  }
  if (type === "announcement" && !isTeacher) {
    throw new ApiError(403, "Only teachers can post announcements");
  }

  const content = str(body.content, "content", { max: 5000 });

  return prisma.$transaction(async (tx) => {
    const row = await tx.content.create({
      data: { communityId: community.id, createdBy: user.id, contentType: "post" },
    });
    const post = await tx.post.create({
      data: { id: row.id, postType: type, body: content },
    });

    await notifyCommunityMembersService(
      community.id,
      user.id,
      {
        type: "new_post",
        refType: "post",
        refId: row.id,
        message: `New ${type}: ${content.slice(0, 80)}`,
      },
      tx,
    );

    return { ...row, ...post, type: "post" };
  });
};

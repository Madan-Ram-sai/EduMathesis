import { prisma } from "../db/index.js";
import { str } from "../utils/validate.js";
import { cloudUrl } from "./cloudinary.service.js";
import { notifyCommunityMembersService } from "./notifications.services.js";
import { getLessonForResource } from "./lesson.service.js";
import { ApiError } from "../utils/ApiError.js";
import { assertUuid } from "../utils/validate.js";

export const createNoteService = async (user, community, body) => {
  const title = str(body.title, "title", { min: 2, max: 200 });
  const description = str(body.description, "description", { max: 2000, optional: true }) ?? "";
  const fileUrl = cloudUrl(body.fileUrl, "fileUrl", "note", community.id);

  return prisma.$transaction(async (tx) => {
    const lesson = await getLessonForResource(tx, body.lessonId, community.id);
    const videoId = assertUuid(body.videoId, "videoId");
    const video = await tx.video.findUnique({
      where: { id: videoId },
      include: { content: { select: { communityId: true, lessonId: true, deletedAt: true } } },
    });
    if (
      !video ||
      video.content.deletedAt ||
      video.content.communityId !== community.id ||
      video.content.lessonId !== lesson.lessonId
    ) {
      throw new ApiError(404, "Video not found in this lesson");
    }
    const content = await tx.content.create({
      data: {
        communityId: community.id,
        createdBy: user.id,
        contentType: "note",
        ...lesson,
      },
    });
    const note = await tx.note.create({
      data: { id: content.id, videoId, title, description, fileUrl },
    });

    await notifyCommunityMembersService(
      community.id,
      user.id,
      {
        type: "new_note",
        refType: "note",
        refId: content.id,
        message: `New lesson note: ${title}`,
      },
      tx,
    );

    return { ...content, ...note, type: "note" };
  });
};

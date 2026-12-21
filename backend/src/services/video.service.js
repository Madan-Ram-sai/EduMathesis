import { prisma } from "../db/index.js";
import { str } from "../utils/validate.js";
import { cloudUrl } from "./cloudinary.service.js";
import { notifyCommunityMembersService } from "./notifications.services.js";
import { getLessonForResource } from "./lesson.service.js";

export const createVideoService = async (user, community, body) => {
  const title = str(body.title, "title", { min: 2, max: 200 });
  const description = str(body.description, "description", { max: 2000, optional: true }) ?? "";
  const videoUrl = cloudUrl(body.videoUrl, "videoUrl", "video", community.id);
  const thumbnailUrl = body.thumbnailUrl
    ? cloudUrl(body.thumbnailUrl, "thumbnailUrl", "video", community.id)
    : "";

  return prisma.$transaction(async (tx) => {
    const lesson = await getLessonForResource(tx, body.lessonId, community.id);
    const content = await tx.content.create({
      data: {
        communityId: community.id,
        createdBy: user.id,
        contentType: "video",
        ...lesson,
      },
    });
    const video = await tx.video.create({
      data: { id: content.id, title, description, videoUrl, thumbnailUrl },
    });

    await notifyCommunityMembersService(
      community.id,
      user.id,
      {
        type: "new_video",
        refType: "video",
        refId: content.id,
        message: `New video: ${title}`,
      },
      tx,
    );

    return { ...content, ...video, type: "video" };
  });
};

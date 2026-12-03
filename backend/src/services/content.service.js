import { v2 as cloudinary } from "cloudinary";
import { ApiError } from "../utils/ApiError.js";
import { assertUuid, int, str } from "../utils/validate.js";
import { prisma } from "../db/index.js";
import { createNotificationService } from "./notifications.services.js";

const POST_TYPES = ["announcement", "doubt", "general"];
const authorSelect = { id: true, name: true, username: true, avatarUrl: true, role: true };

export const getCloudinarySignatureService = (community) => {
  const { CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: secret } = process.env;
  if (!cloud || !apiKey || !secret) throw new ApiError(500, "Cloudinary is not configured on the server");
  const timestamp = Math.round(Date.now() / 1000);
  const folder = `edumathesis/${community.id}/videos`;
  const signature = cloudinary.utils.api_sign_request({ folder, timestamp }, secret);
  return { cloudName: cloud, apiKey, timestamp, folder, signature, uploadUrl: `https://api.cloudinary.com/v1_1/${cloud}/video/upload` };
};

const cloudUrl = (v, label) => {
  const url = str(v, label, { max: 600 });
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  if (!url.startsWith(`https://res.cloudinary.com/${cloud}/`)) throw new ApiError(400, `${label} must be a Cloudinary URL from this account`);
  return url;
};

export const createVideoService = async (user, community, body) => {
  const title = str(body.title, "title", { min: 2, max: 200 });
  const description = str(body.description, "description", { max: 2000, optional: true }) ?? "";
  const videoUrl = cloudUrl(body.videoUrl, "videoUrl");
  const thumbnailUrl = body.thumbnailUrl ? cloudUrl(body.thumbnailUrl, "thumbnailUrl") : "";

  const created = await prisma.$transaction(async (tx) => {
    const content = await tx.content.create({
      data: { communityId: community.id, createdBy: user.id, contentType: "video" },
    });
    const video = await tx.video.create({
      data: { id: content.id, title, description, videoUrl, thumbnailUrl },
    });
    const members = await tx.communityMember.findMany({
      where: { communityId: community.id, NOT: { userId: user.id } },
      select: { userId: true },
    });
    if (members.length) {
      await createNotificationService(
        members.map(({ userId }) => ({
          userId,
          type: "new_video",
          refType: "video",
          refId: content.id,
          communityId: community.id,
          message: `New video: ${title}`,
        })),
        tx,
      );
    }

    return { ...content, ...video, type: "video" };
  });
  return created;
};

export const createPostService = async (user, community, isTeacherHere, body) => {
  const type = body.type ?? "general";
  if (!POST_TYPES.includes(type)) throw new ApiError(400, `type must be one of ${POST_TYPES.join(", ")}`);
  if (type === "announcement" && !isTeacherHere) throw new ApiError(403, "Only teachers can post announcements");
  const content = str(body.content, "content", { max: 5000 });

  return prisma.$transaction(async (tx) => {
    const row = await tx.content.create({
      data: { communityId: community.id, createdBy: user.id, contentType: "post" },
    });
    const post = await tx.post.create({ data: { id: row.id, postType: type, body: content } });
    return { ...row, ...post, type: "post" };
  });
};

const enc = (c) => Buffer.from(`${new Date(c.createdAt).toISOString()}|${c.id}`).toString("base64url");
const dec = (s) => {
  try {
    const [at, id] = Buffer.from(s, "base64url").toString().split("|");
    const date = new Date(at);
    if (isNaN(date) || !id) throw new Error();
    return { at: date, id: assertUuid(id) };
  } catch {
    throw new ApiError(400, "Invalid cursor");
  }
};

const shape = (rows, videos, posts, authors) => {
  const v = new Map(videos.map((x) => [x.id, x]));
  const p = new Map(posts.map((x) => [x.id, x]));
  const a = new Map(authors.map((x) => [x.id, x]));
  return rows.map((c) => ({
    id: c.id, type: c.contentType, communityId: c.communityId, createdAt: c.createdAt,
    author: a.get(c.createdBy) ?? null,
    ...(c.contentType === "video" ? v.get(c.id) : p.get(c.id)),
  }));
};

export const listFeedService = async (communityId, { type, cursor, limit }) => {
  if (type && !["video", "post"].includes(type)) throw new ApiError(400, "type must be 'video' or 'post'");
  const take = int(limit, "limit", { min: 1, max: 50, def: 20 });
  const decodedCursor = cursor ? dec(cursor) : null;
  const rows = await prisma.content.findMany({
    where: {
      communityId,
      deletedAt: null,
      ...(type ? { contentType: type } : {}),
      ...(decodedCursor
        ? {
            OR: [
              { createdAt: { lt: decodedCursor.at } },
              { createdAt: decodedCursor.at, id: { lt: decodedCursor.id } },
            ],
          }
        : {}),
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: take + 1,
  });
  const page = rows.slice(0, take);
  const videoIds = page.filter((c) => c.contentType === "video").map((c) => c.id);
  const postIds = page.filter((c) => c.contentType === "post").map((c) => c.id);
  const authorIds = [...new Set(page.map((c) => c.createdBy))];
  const [videos, posts, authors] = await Promise.all([
    videoIds.length ? prisma.video.findMany({ where: { id: { in: videoIds } } }) : [],
    postIds.length ? prisma.post.findMany({ where: { id: { in: postIds } } }) : [],
    authorIds.length
      ? prisma.user.findMany({ where: { id: { in: authorIds } }, select: authorSelect })
      : [],
  ]);
  return { items: shape(page, videos, posts, authors), nextCursor: rows.length > take ? enc(page[page.length - 1]) : null };
};

export const getContentService = async (user, id) => {
  assertUuid(id, "content id");
  const c = await prisma.content.findFirst({ where: { id, deletedAt: null } });
  if (!c) throw new ApiError(404, "Content not found");
  if (
    user.role !== "admin" &&
    !(await prisma.communityMember.findFirst({ where: { communityId: c.communityId, userId: user.id } }))
  ) {
    throw new ApiError(403, "You are not a member of this community");
  }
  const [videos, posts, authors] = await Promise.all([
    c.contentType === "video" ? prisma.video.findMany({ where: { id: c.id } }) : [],
    c.contentType === "post" ? prisma.post.findMany({ where: { id: c.id } }) : [],
    prisma.user.findMany({ where: { id: c.createdBy }, select: authorSelect }),
  ]);
  return shape([c], videos, posts, authors)[0];
};

export const deleteContentService = async (user, id) => {
  assertUuid(id, "content id");
  const c = await prisma.content.findFirst({ where: { id, deletedAt: null } });
  if (!c) throw new ApiError(404, "Content not found");
  if (c.createdBy !== user.id && user.role !== "admin") throw new ApiError(403, "Only the uploader or an admin can delete this");
  return prisma.$transaction(async (tx) => {
    const deletedAt = new Date();
    await tx.content.update({ where: { id }, data: { deletedAt } });
    const { count } = await tx.comment.updateMany({
      where: { contentId: id, deletedAt: null },
      data: { deletedAt },
    });
    return { deletedComments: count };
  });
};

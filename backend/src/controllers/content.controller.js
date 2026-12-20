import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { ApiError } from "../utils/ApiError.js";
import {
  deleteContentService,
  getContentService,
  listFeedService,
} from "../services/content.service.js";
import { createVideoService } from "../services/video.service.js";
import { createPostService } from "../services/post.service.js";
import { getCloudinarySignatureService } from "../services/cloudinary.service.js";

const teachersOnly = (req) => {
  if (!req.isTeacher) throw new ApiError(403, "Only teachers can upload videos");
};

export const getUploadSignature = (kind) =>
  asyncHandler(async (req, res) => {
    if (kind !== "submission") teachersOnly(req);

    const signature = getCloudinarySignatureService(
      req.user,
      req.community.id,
      kind
    );

    return res
      .status(200)
      .json(new ApiResponse(200, signature, "OK"));
  });

export const createVideo = asyncHandler(async (req, res) => {
  teachersOnly(req);

  const video = await createVideoService(
    req.user,
    req.community,
    req.body ?? {}
  );

  return res
    .status(201)
    .json(new ApiResponse(201, video, "Video published"));
});

export const createPost = asyncHandler(async (req, res) => {
  const post = await createPostService(
    req.user,
    req.community,
    req.isTeacher,
    req.body ?? {}
  );

  return res
    .status(201)
    .json(new ApiResponse(201, post, "Post created"));
});

export const listCommunityFeed = asyncHandler(async (req, res) => {
  const { type, cursor, limit } = req.query;
  const feed = await listFeedService(
    req.user,
    req.community.id,
    { type, cursor, limit }
  );

  return res
    .status(200)
    .json(new ApiResponse(200, feed, "OK"));
});

export const getContent = asyncHandler(async (req, res) => {
  const content = await getContentService(req.user, req.params.id);

  return res
    .status(200)
    .json(new ApiResponse(200, content, "OK"));
});

export const deleteContent = asyncHandler(async (req, res) => {
  const deletedContent = await deleteContentService(
    req.user,
    req.params.id
  );

  return res
    .status(200)
    .json(new ApiResponse(200, deletedContent, "Deleted"));
});

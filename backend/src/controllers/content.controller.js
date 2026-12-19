import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { ApiError } from "../utils/ApiError.js";
import {
  createPostService,
  createVideoService,
  deleteContentService,
  getCloudinarySignatureService,
  getContentService,
  listFeedService,
} from "../services/content.service.js";

const teachersOnly = (req) => {
  if (!req.isTeacherHere) throw new ApiError(403, "Only teachers of this community can upload videos");
};

export const getUploadSignature = asyncHandler(async (req, res) => {
  teachersOnly(req);

  const signature = getCloudinarySignatureService(req.community);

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
    req.isTeacherHere,
    req.body ?? {}
  );

  return res
    .status(201)
    .json(new ApiResponse(201, post, "Post created"));
});

export const listCommunityFeed = asyncHandler(async (req, res) => {
  const { type, cursor, limit } = req.query;
  const feed = await listFeedService(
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

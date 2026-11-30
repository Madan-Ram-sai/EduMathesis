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

const ok = (res, code, data, message) => res.status(code).json(new ApiResponse(code, data, message));
const teachersOnly = (req) => {
  if (!req.isTeacherHere) throw new ApiError(403, "Only teachers of this community can upload videos");
};

export const getUploadSignature = asyncHandler(async (req, res) => {
  teachersOnly(req);
  ok(res, 200, getCloudinarySignatureService(req.community), "OK");
});

export const createVideo = asyncHandler(async (req, res) => {
  teachersOnly(req);
  ok(res, 201, await createVideoService(req.user, req.community, req.body ?? {}), "Video published");
});

export const createPost = asyncHandler(async (req, res) => {
  ok(res, 201, await createPostService(req.user, req.community, req.isTeacherHere, req.body ?? {}), "Post created");
});

export const listCommunityFeed = asyncHandler(async (req, res) => {
  const { type, cursor, limit } = req.query;
  ok(res, 200, await listFeedService(req.community.id, { type, cursor, limit }), "OK");
});

export const getContent = asyncHandler(async (req, res) => {
  ok(res, 200, await getContentService(req.user, req.params.id), "OK");
});

export const deleteContent = asyncHandler(async (req, res) => {
  ok(res, 200, await deleteContentService(req.user, req.params.id), "Deleted");
});

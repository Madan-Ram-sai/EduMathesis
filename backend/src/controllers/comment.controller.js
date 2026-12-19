import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import {
  addCommentService,
  listCommentsService,
  editCommentService,
} from "../services/comment.service.js";

export const addComment = asyncHandler(async (req, res) => {
  const comment = await addCommentService(req.user, req.params.id, req.body ?? {});
  res.status(201).json(
    new ApiResponse(201, comment, "Comment added"),
  );
});

export const listComments = asyncHandler(async (req, res) => {
  const comments = await listCommentsService(req.user, req.params.id, req.query);
  res.status(200).json(
    new ApiResponse(200, comments, "OK"),
  );
});

export const editComment = asyncHandler(async (req, res) => {
  const comment = await editCommentService(req.user, req.params.id, req.body ?? {});
  res.status(200).json(
    new ApiResponse(200, comment, "Comment updated"),
  );
})

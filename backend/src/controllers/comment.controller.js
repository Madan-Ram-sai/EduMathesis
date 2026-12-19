import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import {
  addCommentService,
} from "../services/comment.service.js";

export const addComment = asyncHandler(async (req, res) => {
    const comment = await addCommentService(req.user, req.params.id, req.body ?? {});
  res.status(201).json(
    new ApiResponse(201, comment, "Comment added"),
  );
});

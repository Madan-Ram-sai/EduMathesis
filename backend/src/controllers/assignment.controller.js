import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import {
  createAssignmentService,
  submitAssignmentService,
} from "../services/assignment.service.js";

const createAssignment = asyncHandler(async (req, res) => {
  const assignment = await createAssignmentService(req.user, req.community, req.body ?? {});
  res.status(201).json(
    new ApiResponse(201, assignment, "Assignment created"),
  );
});
 

const submitAssignment = asyncHandler(async (req, res) => {
  const submission = await submitAssignmentService(req.user, req.params.id, req.body ?? {});
  res.status(201).json(
    new ApiResponse(201, submission, "Assignment submitted"),
  );
});

export {
  createAssignment,
  submitAssignment,
};
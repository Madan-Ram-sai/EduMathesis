import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import {
  createAssignmentService,
  submitAssignmentService,
  listSubmissionsService,
  gradeSubmissionService,
  listAssignmentsService,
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

const listSubmissions = asyncHandler(async (req, res) => {
  const submissions = await listSubmissionsService(req.user, req.params.id, req.query);
  res.status(200).json(
    new ApiResponse(200, submissions, "OK"),
  );
});

const gradeSubmission = asyncHandler(async (req, res) => {
  const result = await gradeSubmissionService(req.user, req.params.submissionId, req.body ?? {});
  res.status(200).json(
    new ApiResponse(200, result, "Graded"),
  );
});

const listAssignments = asyncHandler(async (req, res) => {
  const assignments = await listAssignmentsService(req.user, req.params.communityId, req.query);
  res.status(200).json(
    new ApiResponse(200, assignments, "OK"),
  );
});

export {
  createAssignment,
  submitAssignment,
  listSubmissions,
  gradeSubmission,
  listAssignments,
};
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { paging } from "../utils/validate.js";
import {
  createTeacherRequestService,
  getMyRequestService,
  listPendingRequestsService,
  reviewTeacherRequestService,
} from "../services/teacher-request.service.js";

export const requestTeacherRole = asyncHandler(async (req, res) => {
  const data = await createTeacherRequestService(req.user);

  return res
    .status(201)
    .json(
      new ApiResponse(
        201,
        data,
        "Request sent. An admin will review it."
      )
    );
});

export const getMyRequest = asyncHandler(async (req, res) => {
  const data = await getMyRequestService(req.user);

  return res
    .status(200)
    .json(new ApiResponse(200, data, "OK"));
});

export const getPendingRequests = asyncHandler(async (req, res) => {
  const data = await listPendingRequestsService(paging(req.query));

  return res
    .status(200)
    .json(new ApiResponse(200, data, "OK"));
});

export const reviewRequest = asyncHandler(async (req, res) => {
  const data = await reviewTeacherRequestService(
    req.user,
    req.params.id,
    req.body?.decision
  );

  return res
    .status(200)
    .json(new ApiResponse(200, data, `Request ${data.status}`));
});

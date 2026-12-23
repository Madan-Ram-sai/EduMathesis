import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { getDashboardService } from "../services/dashboard.service.js";

// One call that returns everything the signed-in user's home page needs.
// The shape depends on the role: student, teacher or admin.
export const getDashboard = asyncHandler(async (req, res) => {
  const data = await getDashboardService(req.user);
  return res.status(200).json(new ApiResponse(200, data, "dashboard retrieved successfully"));
});

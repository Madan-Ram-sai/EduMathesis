import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { assertUuid } from "../utils/validate.js";
import { prisma } from "../db/index.js";

export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    throw new ApiError(403, `Role '${req.user?.role || "unauthenticated"}' is not allowed to do this`);
  }
  next();
};

// Loads the community from :id or :communityId. Members and admins pass.
// Sets req.community, req.membership (null for admins who aren't members) and req.isTeacherHere.
export const requireCommunityMember = asyncHandler(async (req, _res, next) => {
  const id = assertUuid(req.params.communityId ?? req.params.id, "community id");
  const community = await prisma.community.findFirst({
    where: { id, deletedAt: null },
  });
  if (!community) throw new ApiError(404, "Community not found");

  const membership = await prisma.communityMember.findFirst({
    where: { userId: req.user.id, communityId: id },
  });
  if (!membership && req.user.role !== "admin") throw new ApiError(403, "You are not a member of this community");

  req.community = community;
  req.membership = membership;
  req.isTeacherHere = req.user.role === "admin" || (req.user.role === "teacher" && !!membership);
  next();
});
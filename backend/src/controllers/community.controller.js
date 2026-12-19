import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { ApiError } from "../utils/ApiError.js";
import { assertUuid, paging } from "../utils/validate.js";
import {
  createCommunityService,
  createJoinCodeService,
  deleteCommunityService,
  getCommunityDetailsService,
  joinCommunityByCodeService,
  leaveCommunityService,
  listCommunitiesForUserService,
  listMembersService,
  removeCommunityMemberService,
  removeCommunityMembersService,
} from "../services/community.service.js";

export const createCommunity = asyncHandler(async (req, res) => {
  const community = await createCommunityService(req.user, req.body ?? {});

  return res
    .status(201)
    .json(new ApiResponse(201, community, "Community created"));
});

export const listMyCommunities = asyncHandler(async (req, res) => {
  const communities = await listCommunitiesForUserService(
    req.user,
    req.query.q?.toString().trim()
  );

  return res
    .status(200)
    .json(new ApiResponse(200, communities, "OK"));
});

export const getCommunity = asyncHandler(async (req, res) => {
  const community = await getCommunityDetailsService(
    req.community,
    req.membership
  );

  return res
    .status(200)
    .json(new ApiResponse(200, community, "OK"));
});

export const getCommunityMembers = asyncHandler(async (req, res) => {
  const { role, q } = req.query;
  const members = await listMembersService(
    req.community.id,
    { role, q },
    paging(req.query)
  );

  return res
    .status(200)
    .json(new ApiResponse(200, members, "OK"));
});

export const generateJoinCode = asyncHandler(async (req, res) => {
  if (!req.isTeacherHere) throw new ApiError(403, "Only teachers of this community can create join codes");

  const joinCode = await createJoinCodeService(
    req.user,
    req.community,
    req.body ?? {}
  );

  return res
    .status(201)
    .json(new ApiResponse(201, joinCode, "Join code created"));
});

export const joinWithCode = asyncHandler(async (req, res) => {
  const community = await joinCommunityByCodeService(
    req.user,
    req.body?.code
  );

  return res
    .status(200)
    .json(new ApiResponse(200, community, "You joined the community"));
});

export const leaveCommunity = asyncHandler(async (req, res) => {
  await leaveCommunityService(req.user, assertUuid(req.params.id, "community id"));

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "You left the community"));
});

export const removeCommunityMember = asyncHandler(async (req, res) => {
  await removeCommunityMemberService(req.params.id, req.params.userId);

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Member removed from the community"));
});

export const removeCommunityMembers = asyncHandler(async (req, res) => {
  const result = await removeCommunityMembersService(req.params.id, req.body?.userIds);

  return res.status(200).json(
    new ApiResponse(
      200,
      result,
      result.removedCount === 1
        ? "Member removed from the community"
        : `${result.removedCount} members removed from the community`
    )
  );
});

export const deleteCommunity = asyncHandler(async (req, res) => {
  await deleteCommunityService(req.params.id);

  return res
    .status(200)
    .json(new ApiResponse(200, {}, "Community deleted"));
});

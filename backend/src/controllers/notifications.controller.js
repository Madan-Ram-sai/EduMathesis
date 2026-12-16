import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import {
  createNotificationService,
  getNotificationsService,
  getUnreadCountService,
  markNotificationReadService,
  markAllNotificationsReadService,
  removeNotificationService,
  muteContentService,
  unmuteContentService,
  listMutedContentService,
  muteCommunityService,
  unmuteCommunityService,
  listMutedCommunitiesService,
} from "../services/notifications.services.js";

const createNotification = asyncHandler(async (req, res) => {
  const notification = await createNotificationService(req.body);

  return res.status(201).json(
    new ApiResponse(201, notification, "notification created successfully"),
  );
});

const listOfNotifcations = asyncHandler(async (req, res) => {
  const { communityId, unreadOnly, limit, offset, category } = req.query;
  const notifications = await getNotificationsService(
    req.user.id,
    communityId,
    unreadOnly === "true",
    limit === undefined ? undefined : Number(limit),
    offset === undefined ? undefined : Number(offset),
    category || null,
  );

  return res.status(200).json(
    new ApiResponse(200, notifications, "notifications retrieved successfully"),
  );
});

const getUnreadCount = asyncHandler(async (req, res) => {
  const result = await getUnreadCountService(req.user.id);

  return res.status(200).json(
    new ApiResponse(200, result, "unread count retrieved successfully"),
  );
});

const markNotificationRead = asyncHandler(async (req, res) => {
  await markNotificationReadService(req.params.notificationId, req.user.id);

  return res.status(200).json(
    new ApiResponse(200, null, "notification marked as read successfully"),
  );
});

const markAllNotificationsRead = asyncHandler(async (req, res) => {
  const result = await markAllNotificationsReadService(
    req.user.id,
    req.query.communityId,
    req.query.category || null,
  );

  return res.status(200).json(
    new ApiResponse(200, result, "all notifications marked as read successfully"),
  );
});

const removeNotification = asyncHandler(async (req, res) => {
  const result = await removeNotificationService(
    req.params.notificationId,
    req.user.id,
  );

  return res.status(200).json(
    new ApiResponse(200, result, "notification deleted successfully"),
  );
});

const muteContent = asyncHandler(async (req, res) => {
  const result = await muteContentService(req.user, req.params.contentId);

  return res.status(200).json(
    new ApiResponse(200, result, "content notifications muted successfully"),
  );
});

const unmuteContent = asyncHandler(async (req, res) => {
  const result = await unmuteContentService(req.user.id, req.params.contentId);

  return res.status(200).json(
    new ApiResponse(200, result, "content notifications unmuted successfully"),
  );
});

const listMutedContent = asyncHandler(async (req, res) => {
  const result = await listMutedContentService(
    req.user.id,
    req.query.communityId || null,
  );

  return res.status(200).json(
    new ApiResponse(200, result, "muted content retrieved successfully"),
  );
});

const muteCommunity = asyncHandler(async (req, res) => {
  const result = await muteCommunityService(req.user, req.params.communityId);

  return res.status(200).json(
    new ApiResponse(200, result, "community notifications muted successfully"),
  );
});

const unmuteCommunity = asyncHandler(async (req, res) => {
  const result = await unmuteCommunityService(req.user.id, req.params.communityId);

  return res.status(200).json(
    new ApiResponse(200, result, "community notifications unmuted successfully"),
  );
});

const listMutedCommunities = asyncHandler(async (req, res) => {
  const result = await listMutedCommunitiesService(req.user.id);

  return res.status(200).json(
    new ApiResponse(200, result, "muted communities retrieved successfully"),
  );
});

export {
  createNotification,
  listOfNotifcations,
  getUnreadCount,
  markNotificationRead,
  markAllNotificationsRead,
  removeNotification,
  muteContent,
  unmuteContent,
  listMutedContent,
  muteCommunity,
  unmuteCommunity,
  listMutedCommunities,
};

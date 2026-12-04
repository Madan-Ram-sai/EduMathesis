import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import {
  createNotificationService,
  getNotificationsService,
  markNotificationReadService,
  markAllNotificationsReadService,
  removeNotificationService,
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

export {
  createNotification,
  listOfNotifcations,
  markNotificationRead,
  markAllNotificationsRead,
  removeNotification,
};

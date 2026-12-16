import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import {
  getUnreadCount,
  listMutedCommunities,
  listMutedContent,
  listOfNotifcations,
  markAllNotificationsRead,
  markNotificationRead,
  muteCommunity,
  muteContent,
  removeNotification,
  unmuteCommunity,
  unmuteContent,
} from "../controllers/notifications.controller.js";

const router = Router();
router.use(verifyJWT);

router.get("/", listOfNotifcations);
router.get("/unread-count", getUnreadCount);
router.get("/mutes/communities", listMutedCommunities);
router.post("/mutes/communities/:communityId", muteCommunity);
router.put("/mutes/communities/:communityId", muteCommunity);
router.delete("/mutes/communities/:communityId", unmuteCommunity);
router.get("/mutes", listMutedContent);
router.post("/mutes/:contentId", muteContent);
router.put("/mutes/:contentId", muteContent);
router.delete("/mutes/:contentId", unmuteContent);
router.patch("/read-all", markAllNotificationsRead);
router.patch("/:notificationId/read", markNotificationRead);
router.delete("/:notificationId", removeNotification);

export default router;

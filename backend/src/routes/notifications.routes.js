import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import {
  listOfNotifcations,
  markAllNotificationsRead,
  markNotificationRead,
} from "../controllers/notifications.controller.js";

const router = Router();
router.use(verifyJWT);

router.get("/", listOfNotifcations);
router.patch("/read-all", markAllNotificationsRead);
router.patch("/:notificationId/read", markNotificationRead);

export default router;

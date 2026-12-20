import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { requireCommunityMember } from "../middlewares/role.middleware.js";
import {
  createPost,
  createVideo,
  deleteContent,
  getContent,
  getUploadSignature,
  listCommunityFeed,
} from "../controllers/content.controller.js";
import commentRoutes from "./comment.routes.js";
import assignmentRoutes from "./assignment.routes.js";

// Mount at /api/v1 (paths below are absolute under it).
const router = Router();
router.use(verifyJWT);

router.get("/communities/:communityId/feed", requireCommunityMember, listCommunityFeed);
router.post(
  "/communities/:communityId/videos/signature",
  requireCommunityMember,
  getUploadSignature("video")
);
router.post("/communities/:communityId/videos", requireCommunityMember, createVideo);
router.post("/communities/:communityId/posts", requireCommunityMember, createPost);
router.get("/content/:id", getContent);
router.delete("/content/:id", deleteContent);

router.use(commentRoutes);
router.use(assignmentRoutes);

export default router;

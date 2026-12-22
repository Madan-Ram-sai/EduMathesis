import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { requireCommunityMember } from "../middlewares/role.middleware.js";
import {
  createPost,
  createNote,
  createLesson,
  createVideo,
  deleteVideo,
  deleteContent,
  getContent,
  getUploadSignature,
  listCommunityFeed,
  listLessons,
  getLesson,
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
router.delete(
  "/communities/:communityId/videos/:videoId",
  requireCommunityMember,
  deleteVideo
);
router.post(
  "/communities/:communityId/notes/signature",
  requireCommunityMember,
  getUploadSignature("note")
);
router.post("/communities/:communityId/notes", requireCommunityMember, createNote);
router.post("/communities/:communityId/posts", requireCommunityMember, createPost);
router.get("/communities/:communityId/lessons", requireCommunityMember, listLessons);
router.post("/communities/:communityId/lessons", requireCommunityMember, createLesson);
router.get("/communities/:communityId/lessons/:lessonId", requireCommunityMember, getLesson);
router.get("/content/:id", getContent);
router.delete("/content/:id", deleteContent);

router.use(commentRoutes);
router.use(assignmentRoutes);

export default router;

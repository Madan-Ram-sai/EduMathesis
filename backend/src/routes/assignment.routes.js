import { Router } from "express";
import { requireCommunityMember, requireRole } from "../middlewares/role.middleware.js";
import { getUploadSignature } from "../controllers/content.controller.js";
import {
  createAssignment,
  gradeSubmission,
  listSubmissions,
  submitAssignment,
  listAssignments,
} from "../controllers/assignment.controller.js";

// Sub-router of content.routes.js (already behind verifyJWT, mounted at /api/v1).
const router = Router();
const inCommunity = "/communities/:communityId";

router.get(`${inCommunity}/assignments`, requireCommunityMember, listAssignments);
router.post(`${inCommunity}/assignments`, requireCommunityMember, requireRole("teacher", "admin"), createAssignment);
router.post(`${inCommunity}/assignments/signature`, requireCommunityMember, requireRole("teacher", "admin"), getUploadSignature("assignment"));
router.post(`${inCommunity}/submissions/signature`, requireCommunityMember, requireRole("student"), getUploadSignature("submission"));

router.post("/assignments/:id/submissions", submitAssignment);
router.get("/assignments/:id/submissions", listSubmissions);
router.patch("/submissions/:submissionId/grade", gradeSubmission);

export default router;

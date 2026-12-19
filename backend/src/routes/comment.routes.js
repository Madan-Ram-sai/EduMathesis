import { Router } from "express";
import { addComment, deleteComment, editComment, listComments } from "../controllers/comment.controller.js";

// Sub-router of content.routes.js (already behind verifyJWT, mounted at /api/v1).
const router = Router();

router.get("/content/:id/comments", listComments);
router.post("/content/:id/comments", addComment);
router.patch("/comments/:id", editComment);
router.delete("/comments/:id", deleteComment);

export default router;
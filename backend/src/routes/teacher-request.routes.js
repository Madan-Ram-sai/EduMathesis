import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { requireRole } from "../middlewares/role.middleware.js";
import { getMyRequest, getPendingRequests, requestTeacherRole, reviewRequest } from "../controllers/teacher-request.controller.js";

const router = Router();
router.use(verifyJWT);

router.post("/", requestTeacherRole);
router.get("/me", getMyRequest);
router.get("/", requireRole("admin"), getPendingRequests);
router.patch("/:id/review", requireRole("admin"), reviewRequest);

export default router;

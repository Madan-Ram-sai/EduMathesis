import { ApiError } from "../utils/ApiError.js";
import { assertUuid } from "../utils/validate.js";
import { prisma } from "../db/index.js";
import { createNotificationService } from "./notifications.services.js";
import { NOTIFICATION_REF_TYPES, NOTIFICATION_TYPES } from "../constants.js";

const personSelect = { id: true, name: true, username: true, email: true, avatarUrl: true, role: true };

export const createTeacherRequestService = async (user) => {
  if (user.role === "teacher" || user.role === "admin") throw new ApiError(409, "You already have teacher access");
  const pendingRequest = await prisma.teacherRequest.findFirst({
    where: { userId: user.id, status: "pending" },
  });
  if (pendingRequest) throw new ApiError(409, "You already have a pending request");
  return prisma.teacherRequest.create({ data: { userId: user.id, status: "pending" } });
};

export const getMyRequestService = async (user) =>
  (await prisma.teacherRequest.findFirst({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  })) ?? null;

export const listPendingRequestsService = async ({ page, limit, skip }) => {
  const [rows, total] = await Promise.all([
    prisma.teacherRequest.findMany({
      where: { status: "pending" },
      orderBy: { createdAt: "asc" },
      skip,
      take: limit,
    }),
    prisma.teacherRequest.count({ where: { status: "pending" } }),
  ]);
  const userIds = rows.map((request) => request.userId);
  const users = userIds.length
    ? await prisma.user.findMany({ where: { id: { in: userIds } }, select: personSelect })
    : [];
  const byId = new Map(users.map((u) => [u.id, u]));
  return { requests: rows.map((r) => ({ ...r, user: byId.get(r.userId) ?? null })), total, page, limit };
};

export const reviewTeacherRequestService = async (admin, requestId, decision) => {
  assertUuid(requestId, "request id");
  if (!["approved", "rejected"].includes(decision)) throw new ApiError(400, "decision must be 'approved' or 'rejected'");

  return prisma.$transaction(async (tx) => {
    const req = await tx.teacherRequest.findUnique({ where: { id: requestId } });
    if (!req) throw new ApiError(404, "Request not found");
    if (req.status !== "pending") throw new ApiError(409, `This request was already ${req.status}`);

    const reviewedAt = new Date();
    const { count } = await tx.teacherRequest.updateMany({
      where: { id: requestId, status: "pending" },
      data: { status: decision, reviewedBy: admin.id, reviewedAt },
    });
    if (count !== 1) throw new ApiError(409, "This request was already reviewed");

    if (decision === "approved") {
      const target = await tx.user.findFirst({
        where: { id: req.userId, deletedAt: null },
        select: personSelect,
      });
      if (target && target.role === "student") {
        await tx.user.update({ where: { id: req.userId }, data: { role: "teacher" } });
      }
    }

    await createNotificationService(
      {
        userId: req.userId,
        type:
          decision === "approved"
            ? NOTIFICATION_TYPES.TEACHER_APPROVED
            : NOTIFICATION_TYPES.TEACHER_REJECTED,
        refType: NOTIFICATION_REF_TYPES.TEACHER_REQUEST,
        refId: req.id,
        message:
          decision === "approved"
            ? "Your teacher request was approved. You can now create join codes and upload content."
            : "Your teacher request was rejected.",
      },
      tx,
    );

    return { ...req, status: decision, reviewedBy: admin.id, reviewedAt };
  });
};
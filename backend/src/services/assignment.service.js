import { prisma } from "../db/index.js";
import { ApiError } from "../utils/ApiError.js";
import { date, paging, str } from "../utils/validate.js";
import { getContentAccessService } from "./access.service.js";
import { cloudUrl } from "./content.service.js";
import {
  createNotificationService,
  notifyCommunityMembersService,
} from "./notifications.services.js";

// Assignments are content rows (type "assignment") + an assignments row with the same id.
// Listing and fetching go through the content service (feed ?type=assignment, GET /content/:id).
export const createAssignmentService = async (user, community, body) => {
  const title = str(body.title, "title", { min: 2, max: 200 });
  const description = str(body.description, "description", { max: 5000, optional: true }) ?? "";
  const fileUrl = body.fileUrl ? cloudUrl(body.fileUrl, "fileUrl", "assignment", community.id) : "";
  const dueDate = date(body.dueDate, "dueDate", { future: true });

  return prisma.$transaction(async (tx) => {
    const content = await tx.content.create({
      data: { communityId: community.id, createdBy: user.id, contentType: "assignment" },
    });
    const assignment = await tx.assignment.create({ data: { id: content.id, title, description, fileUrl, dueDate } });
    await notifyCommunityMembersService(
      community.id,
      user.id,
      {
        type: "new_assignment",
        refType: "assignment",
        refId: content.id,
        message: `New assignment: ${title}`,
      },
      tx,
    );
    return { ...content, ...assignment, type: "assignment" };
  });
};

// Students only, one submission each. Late if past the due date.
export const submitAssignmentService = async (user, assignmentId, body) => {
  if (user.role !== "student") throw new ApiError(403, "Only students can submit assignments");
  const { content } = await getContentAccessService(user, assignmentId, {
    type: "assignment",
    include: { assignment: true },
  });
  const { assignment } = content;
  const fileUrl = cloudUrl(body.fileUrl, "fileUrl", "submission", content.communityId, user.id);
  const status = new Date() > assignment.dueDate ? "late" : "submitted";

  try {
    return await prisma.$transaction(async (tx) => {
      const submission = await tx.assignmentSubmission.create({
        data: { assignmentId, studentId: user.id, fileUrl, status },
      });
      await createNotificationService(
        {
          userId: content.createdBy,
          type: "assignment_submitted",
          refType: "assignment",
          refId: assignmentId,
          communityId: content.communityId,
          message: `${user.name} submitted "${assignment.title}"`,
        },
        tx,
      );
      return submission;
    });
  } catch (e) {
    if (e.code === "P2002") throw new ApiError(409, "You already submitted this assignment");
    throw e;
  }
};

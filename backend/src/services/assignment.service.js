import { prisma } from "../db/index.js";
import { ApiError } from "../utils/ApiError.js";
import { assertUuid, date, paging, str } from "../utils/validate.js";
import { getContentAccessService } from "./access.service.js";
import { authorSelect,listFeedService } from "./content.service.js";
import { cloudUrl } from "./cloudinary.service.js";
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

export const listSubmissionsService = async (user, assignmentId, query) => {
  const { isTeacher } = await getContentAccessService(user, assignmentId, { type: "assignment" });
  if (!isTeacher) throw new ApiError(403, "Only teachers can view submissions");
  const { page, limit, skip } = paging(query);
  const where = { assignmentId };
  const [items, total] = await Promise.all([
    prisma.assignmentSubmission.findMany({
      where,
      orderBy: { submittedAt: "desc" },
      skip,
      take: limit,
      include: { student: { select: authorSelect } },
    }),
    prisma.assignmentSubmission.count({ where }),
  ]);
  return { items, total, page, limit };
};

export const gradeSubmissionService = async (user, submissionId, body) => {
  assertUuid(submissionId, "submission id");
  const submission = await prisma.assignmentSubmission.findUnique({
    where: { id: submissionId },
    include: { assignment: { select: { title: true } } },
  });
  if (!submission) throw new ApiError(404, "Submission not found");

  const { content, isTeacher } = await getContentAccessService(user, submission.assignmentId, { type: "assignment" });
  if (!isTeacher) throw new ApiError(403, "Only teachers can grade");

  const grade = str(body.grade, "grade", { max: 50 });
  const feedback = str(body.feedback, "feedback", { max: 2000, optional: true }) ?? "";

  return prisma.$transaction(async (tx) => {
    const graded = await tx.assignmentSubmission.update({
      where: { id: submissionId },
      data: { grade, feedback, status: "graded", gradedById: user.id, gradedAt: new Date() },
    });
    await createNotificationService(
      {
        userId: submission.studentId,
        type: "assignment_graded",
        refType: "assignment",
        refId: submission.assignmentId,
        communityId: content.communityId,
        message: `Your submission for "${submission.assignment.title}" was graded`,
      },
      tx,
    );
    return graded;
  });
};

export const listAssignmentsService = async(user, communityId, query) => {
  assertUuid(communityId, "community id");
  
  const { cursor, limit } = query;

  return listFeedService(user, communityId, {
    type: "assignment",
    cursor,
    limit,
  });
};
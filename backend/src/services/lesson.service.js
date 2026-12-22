import { prisma } from "../db/index.js";
import { ApiError } from "../utils/ApiError.js";
import { assertUuid, str } from "../utils/validate.js";
import { details, shape } from "./content.service.js";

const lessonSelect = {
  id: true,
  communityId: true,
  title: true,
  position: true,
  createdAt: true,
};

export const createLessonService = async (user, community, body) => {
  const title = str(body.title, "title", { min: 2, max: 200 });

  return prisma.$transaction(async (tx) => {
    const last = await tx.lesson.aggregate({
      where: { communityId: community.id, deletedAt: null },
      _max: { position: true },
    });
    return tx.lesson.create({
      data: {
        communityId: community.id,
        createdBy: user.id,
        title,
        position: (last._max.position ?? 0) + 1,
      },
      select: lessonSelect,
    });
  });
};

const withResources = (userId) => ({
  ...lessonSelect,
  resources: {
    where: { deletedAt: null, contentType: { in: ["video", "note"] } },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    include: details(userId),
  },
});
const shapeLesson = (lesson) => ({ ...lesson, resources: lesson.resources.map(shape) });

export const listLessonsService = async (user, communityId) => {
  const lessons = await prisma.lesson.findMany({
    where: { communityId, deletedAt: null },
    orderBy: { position: "asc" },
    select: withResources(user.id),
  });
  return lessons.map(shapeLesson);
};

// One lesson with its videos and notes (used by the video watch page).
export const getLessonService = async (user, communityId, lessonId) => {
  const id = assertUuid(lessonId, "lessonId");
  const lesson = await prisma.lesson.findFirst({
    where: { id, communityId, deletedAt: null },
    select: withResources(user.id),
  });
  if (!lesson) throw new ApiError(404, "Lesson not found");
  return shapeLesson(lesson);
};

export const getLessonForResource = async (tx, lessonId, communityId) => {
  const id = assertUuid(lessonId, "lessonId");
  const lesson = await tx.lesson.findFirst({
    where: { id, communityId, deletedAt: null },
    select: { id: true },
  });
  if (!lesson) throw new ApiError(404, "Lesson not found");
  const last = await tx.content.aggregate({
    where: { lessonId: id, deletedAt: null },
    _max: { position: true },
  });
  return { lessonId: id, position: (last._max.position ?? 0) + 1 };
};

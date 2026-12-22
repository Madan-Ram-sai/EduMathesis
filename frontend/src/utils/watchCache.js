// Tiny in-memory cache (cleared on page reload). The app remounts a page on every route change,
// so without this, clicking the next lecture would flash skeletons and refetch the whole lesson.
// Pages render from here first, then refresh from the server in the background.
const contents = new Map();
const lessons = new Map();

export const cachedContent = (id) => contents.get(id) ?? null;
export const rememberContent = (item) => {
  contents.set(item.id, item);
  return item;
};

const lessonKey = (communityId, lessonId) => `${communityId}:${lessonId}`;
export const cachedLesson = (communityId, lessonId) => lessons.get(lessonKey(communityId, lessonId)) ?? null;
export const rememberLesson = (communityId, lesson) => {
  lessons.set(lessonKey(communityId, lesson.id), lesson);
  lesson.resources.forEach(rememberContent); // sibling videos can now open instantly
  return lesson;
};

import http from "./http";

const data = (response) => response.data.data;

// One lesson with its videos and notes (in order).
export const getLesson = (communityId, lessonId) =>
  http.get(`/communities/${communityId}/lessons/${lessonId}`).then(data);

// Fallback "more videos" for videos that are not inside a lesson.
export const listCommunityVideos = (communityId, limit = 12) =>
  http.get(`/communities/${communityId}/feed`, { params: { type: "video", limit } }).then(data);

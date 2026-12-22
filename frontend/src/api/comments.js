import http from "./http";

const data = (response) => response.data.data;

// Works for any content type (video, post, assignment, note).
export const listComments = (contentId, params = {}) =>
  http.get(`/content/${contentId}/comments`, { params }).then(data);
export const addComment = (contentId, body) =>
  http.post(`/content/${contentId}/comments`, body).then(data); // body: { content, parentId? }
export const editComment = (commentId, body) => http.patch(`/comments/${commentId}`, body).then(data);
export const deleteComment = (commentId) => http.delete(`/comments/${commentId}`).then(data);

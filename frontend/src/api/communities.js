import http from "./http";

const data = (response) => response.data.data;

export const listCommunities = (q = "") =>
  http.get("/communities", { params: q ? { q } : {} }).then(data);
export const getCommunity = (id) => http.get(`/communities/${id}`).then(data);
export const getCommunityMembers = (id, params = {}) =>
  http.get(`/communities/${id}/members`, { params }).then(data);
export const createCommunity = (body) => http.post("/communities", body).then(data);
export const deleteCommunity = (id) => http.delete(`/communities/${id}`).then(data);
export const removeCommunityMember = (communityId, userId) =>
  http.delete(`/communities/${communityId}/members/${userId}`).then(data);
export const removeCommunityMembers = (communityId, userIds) =>
  http.delete(`/communities/${communityId}/members`, { data: { userIds } }).then(data);
export const joinCommunity = (code) => http.post("/communities/join", { code }).then(data);
export const leaveCommunity = (id) => http.delete(`/communities/${id}/leave`).then(data);
export const createCommunityJoinCode = (id, body) =>
  http.post(`/communities/${id}/join-codes`, body).then(data);

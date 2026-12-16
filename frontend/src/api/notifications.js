import http from "./http";

const data = (response) => response.data.data;

export const listNotifications = (params = {}) =>
  http.get("/notifications", { params }).then(data);
export const getUnreadNotificationCount = () =>
  http.get("/notifications/unread-count").then(data);
export const markNotificationRead = (id) =>
  http.patch(`/notifications/${id}/read`).then(data);
export const markAllNotificationsRead = (arg) => {
  const params =
    typeof arg === "string"
      ? { communityId: arg }
      : arg && typeof arg === "object"
        ? Object.fromEntries(Object.entries(arg).filter(([, value]) => Boolean(value)))
        : undefined;
  return http.patch("/notifications/read-all", null, { params }).then(data);
};
export const deleteNotification = (id) =>
  http.delete(`/notifications/${id}`).then(data);
export const listMutedContent = (communityId) =>
  http.get("/notifications/mutes", {
    params: communityId ? { communityId } : undefined,
  }).then(data);
export const muteContent = (contentId) =>
  http.post(`/notifications/mutes/${contentId}`).then(data);
export const unmuteContent = (contentId) =>
  http.delete(`/notifications/mutes/${contentId}`).then(data);
export const listMutedCommunities = () =>
  http.get("/notifications/mutes/communities").then(data);
export const muteCommunity = (communityId) =>
  http.post(`/notifications/mutes/communities/${communityId}`).then(data);
export const unmuteCommunity = (communityId) =>
  http.delete(`/notifications/mutes/communities/${communityId}`).then(data);

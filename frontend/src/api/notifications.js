import http from "./http";

const data = (response) => response.data.data;

export const listNotifications = (params = {}) =>
  http.get("/notifications", { params }).then(data);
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

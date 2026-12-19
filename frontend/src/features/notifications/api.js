import { api } from "@/shared/api/client";

export function listNotifications({ status, kind, offset = 0, limit = 20 } = {}) {
  return api.get("/notifications", {
    params: { status, kind, offset, limit },
  });
}

export function getUnreadNotificationCount() {
  return api.get("/notifications/unread-count");
}

export function markNotificationAsRead(notificationId) {
  return api.patch(`/notifications/${notificationId}/read`);
}

export function markAllNotificationsAsRead(payload) {
  return api.post("/notifications/read-all", payload);
}

export function deleteNotification(notificationId) {
  return api.del(`/notifications/${notificationId}`);
}

export function clearReadNotifications() {
  return api.del("/notifications");
}

import { api } from "@/shared/api/client";

export function listNotifications({ status, kind, offset = 0, limit = 20 } = {}) {
  return api.get("/notifications", {
    params: { status, kind, offset, limit },
  });
}

export function getUnreadNotificationCount() {
  return api
    .get("/notifications", { params: { status: "unread", limit: 1 } })
    .then((res) => ({ unread_count: res?.unread_count ?? 0 }));
}

export function markNotificationAsRead(notificationId) {
  return api.post("/notifications/read-all", {
    notification_ids: [notificationId],
  });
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

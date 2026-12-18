import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import * as api from "./api";

export const notificationKeys = {
  all: ["notifications"],
  list: (filters) => ["notifications", "list", filters],
  unreadCount: ["notifications", "unread-count"],
};

export function useUnreadNotificationCount({ enabled = true } = {}) {
  return useQuery({
    queryKey: notificationKeys.unreadCount,
    queryFn: api.getUnreadNotificationCount,
    enabled,
    staleTime: 30 * 1000,
    refetchInterval: 60 * 1000,
    refetchOnWindowFocus: true,
  });
}

export function useNotifications({
  status,
  kind,
  limit = 20,
  enabled = true,
} = {}) {
  return useInfiniteQuery({
    queryKey: notificationKeys.list({ status: status || null, kind: kind || null, limit }),
    queryFn: ({ pageParam = 0 }) =>
      api.listNotifications({
        status: status || undefined,
        kind: kind || undefined,
        offset: pageParam,
        limit,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => {
      if (!lastPage?.has_more) return undefined;
      return (lastPage.offset ?? 0) + (lastPage.limit ?? limit);
    },
    enabled,
  });
}

export function useMarkNotificationRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.markNotificationAsRead,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => api.markAllNotificationsAsRead(payload),
    onSuccess: (data) => {
      if (typeof data?.unread_count === "number") {
        qc.setQueryData(notificationKeys.unreadCount, {
          unread_count: data.unread_count,
        });
      }
      qc.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useDeleteNotification() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.deleteNotification,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useClearReadNotifications() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.clearReadNotifications,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

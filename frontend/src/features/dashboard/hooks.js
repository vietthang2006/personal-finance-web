import { useQuery } from "@tanstack/react-query";
import {
  getDashboardBreakdown,
  getDashboardOverview,
  getDashboardTrends,
} from "./api";

export const dashboardKeys = {
  all: ["dashboard"],
  overview: (params) => ["dashboard", "overview", params],
  trends: (months) => ["dashboard", "trends", { months }],
  breakdown: (params) => ["dashboard", "breakdown", params],
};

export function useDashboardOverview({ month, recentLimit = 5 } = {}) {
  const normalizedMonth = month || null;
  return useQuery({
    queryKey: dashboardKeys.overview({ month: normalizedMonth, recentLimit }),
    queryFn: () =>
      getDashboardOverview({
        month: normalizedMonth ?? undefined,
        recentLimit,
      }),
    placeholderData: (previousData) => previousData,
  });
}

export function useDashboardTrends({ months = 6, enabled = true } = {}) {
  return useQuery({
    queryKey: dashboardKeys.trends(months),
    queryFn: () => getDashboardTrends({ months }),
    enabled,
  });
}

export function useDashboardBreakdown({
  fromDate,
  toDate,
  kind = "expense",
  enabled = true,
} = {}) {
  return useQuery({
    queryKey: dashboardKeys.breakdown({ fromDate, toDate, kind }),
    queryFn: () => getDashboardBreakdown({ fromDate, toDate, kind }),
    enabled: Boolean(fromDate && toDate) && enabled,
  });
}

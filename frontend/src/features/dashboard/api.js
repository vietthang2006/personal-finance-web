import { api } from "@/shared/api/client";

export function getDashboardOverview({ month, recentLimit = 5 } = {}) {
  return api.get("/dashboard/overview", {
    params: {
      month: month || undefined,
      recent_limit: recentLimit,
    },
  });
}

export function getDashboardTrends({ months = 6 } = {}) {
  return api.get("/dashboard/trends", {
    params: { months },
  });
}

export function getDashboardBreakdown({
  fromDate,
  toDate,
  kind = "expense",
} = {}) {
  return api.get("/dashboard/breakdown", {
    params: {
      from_date: fromDate,
      to_date: toDate,
      kind,
    },
  });
}

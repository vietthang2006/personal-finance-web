import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Bell,
  BellOff,
  CheckCheck,
  CheckCircle2,
  CreditCard,
  FileUp,
  Info,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import { Avatar, Badge, Button, SegmentedControl, Spinner } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatDateTime } from "@/shared/lib/formatDate";
import {
  useClearReadNotifications,
  useDeleteNotification,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from "../hooks";

const SEVERITY_STYLES = {
  info: {
    iconBg: "border-brand-border bg-brand-100 text-brand-700",
    badgeVariant: "brand",
    viLabel: "Thông tin",
    enLabel: "Info",
  },
  success: {
    iconBg: "border-income-border bg-income-bg text-income",
    badgeVariant: "income",
    viLabel: "Hoàn thành",
    enLabel: "Success",
  },
  warning: {
    iconBg: "border-warning-border bg-warning-bg text-warning",
    badgeVariant: "warning",
    viLabel: "Cảnh báo",
    enLabel: "Warning",
  },
  danger: {
    iconBg: "border-danger-border bg-danger-bg text-danger",
    badgeVariant: "danger",
    viLabel: "Khẩn cấp",
    enLabel: "Urgent",
  },
};

function getNotificationIcon(kind, severity) {
  switch (kind) {
    case "budget_warning":
      return AlertTriangle;
    case "budget_exceeded":
      return ShieldAlert;
    case "goal_achieved":
      return Trophy;
    case "credit_card_due_soon":
      return CreditCard;
    case "import_confirmed":
      return FileUp;
    case "security_password_changed":
      return ShieldCheck;
    default:
      if (severity === "danger") return ShieldAlert;
      if (severity === "warning") return AlertTriangle;
      if (severity === "success") return CheckCircle2;
      return Info;
  }
}

function NotificationListSkeleton() {
  return (
    <div className="space-y-3 p-4" aria-busy="true">
      {[0, 1, 2, 3].map((idx) => (
        <div
          key={idx}
          className="flex items-start gap-3 rounded-none border border-border-soft bg-surface/60 p-3.5"
        >
          <div className="size-9 shrink-0 rounded-none skeleton-shimmer" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-3.5 w-3/4 rounded-none skeleton-shimmer" />
            <div className="h-3 w-full rounded-none skeleton-shimmer" />
            <div className="h-3 w-1/3 rounded-none skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function NotificationDrawer({ open, onClose }) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const navigate = useNavigate();

  const [tab, setTab] = useState("all");
  const statusFilter = tab === "unread" ? "unread" : undefined;

  const listQuery = useNotifications({
    status: statusFilter,
    limit: 20,
    enabled: open,
  });

  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const deleteOne = useDeleteNotification();
  const clearRead = useClearReadNotifications();

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  const items = useMemo(() => {
    const pages = listQuery.data?.pages ?? [];
    return pages.flatMap((page) => page?.items ?? []);
  }, [listQuery.data]);

  const firstPage = listQuery.data?.pages?.[0];
  const unreadCount = firstPage?.unread_count ?? 0;
  const totalCount = firstPage?.total ?? items.length;
  const hasReadItems = items.some((item) => item.status === "read") || totalCount > unreadCount;

  if (!open) return null;

  function handleItemClick(item) {
    if (item.status === "unread") {
      markRead.mutate(item.id);
    }
    onClose();
    if (item.action_url) {
      navigate(item.action_url, {
        state: {
          notificationId: item.id,
          notificationKind: item.kind,
          notificationMetadata: item.metadata ?? null,
        },
      });
    }
  }

  function handleDelete(e, notificationId) {
    e.stopPropagation();
    deleteOne.mutate(notificationId);
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? "Notifications" : "Trung tâm thông báo"}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-overlay backdrop-blur-xs transition-opacity"
        aria-hidden="true"
        onClick={onClose}
      />

      {/* Drawer Panel (0px architectural slab) */}
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col rounded-none border-l border-border-strong/70 bg-shell shadow-shell">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-border-soft bg-surface-subtle px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-none border border-brand-border bg-brand-100 text-brand-700">
              <Bell className="size-[18px]" strokeWidth={1.85} aria-hidden="true" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-ink-primary">
                  {isEn ? "Notifications" : "Thông báo"}
                </h2>
                {unreadCount > 0 && (
                  <Badge variant="brand" size="sm">
                    {unreadCount} {isEn ? "unread" : "chưa đọc"}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-ink-muted">
                {isEn
                  ? "Budget alerts, goals, card due dates & security"
                  : "Cảnh báo ngân sách, mục tiêu, hạn thẻ & bảo mật"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? "Close notifications" : "Đóng thông báo"}
            className="inline-flex size-9 cursor-pointer items-center justify-center rounded-[10px] border border-border bg-surface text-ink-secondary transition-colors hover:border-border-strong hover:bg-brand-50 hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
          >
            <X className="size-4.5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {/* Filter & bulk actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-soft bg-surface/60 px-5 py-3">
          <SegmentedControl
            size="sm"
            options={[
              { value: "all", label: isEn ? "All" : "Tất cả" },
              {
                value: "unread",
                label: isEn ? "Unread" : "Chưa đọc",
              },
            ]}
            value={tab}
            onChange={setTab}
            ariaLabel={isEn ? "Filter notifications" : "Lọc thông báo"}
          />

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={unreadCount === 0 || markAllRead.isPending}
              onClick={() => markAllRead.mutate(undefined)}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8px] border border-border bg-shell px-3 text-xs font-semibold text-brand-700 transition-colors hover:border-border-strong hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
            >
              <CheckCheck className="size-3.5" strokeWidth={2} aria-hidden="true" />
              <span>{isEn ? "Mark all read" : "Đọc tất cả"}</span>
            </button>

            <button
              type="button"
              disabled={!hasReadItems || clearRead.isPending}
              onClick={() => clearRead.mutate()}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[8px] border border-border bg-shell px-2.5 text-xs font-medium text-ink-muted transition-colors hover:border-danger-border hover:bg-danger-bg hover:text-danger disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
              title={isEn ? "Clear all read notifications" : "Dọn sạch thông báo đã đọc"}
            >
              <Trash2 className="size-3.5" strokeWidth={1.85} aria-hidden="true" />
              <span className="hidden sm:inline">{isEn ? "Clear read" : "Dọn đã đọc"}</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {listQuery.isLoading ? (
            <NotificationListSkeleton />
          ) : listQuery.isError ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <p className="text-sm font-medium text-danger">
                {listQuery.error?.message ||
                  (isEn
                    ? "Could not load notifications."
                    : "Không thể tải danh sách thông báo.")}
              </p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-4"
                onClick={() => listQuery.refetch()}
              >
                <RotateCcw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>{isEn ? "Retry" : "Thử lại"}</span>
              </Button>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <Avatar
                icon={<BellOff strokeWidth={1.75} />}
                tone="brand"
                size="lg"
                className="mb-3"
              />
              <p className="text-sm font-semibold text-ink-primary">
                {tab === "unread"
                  ? isEn
                    ? "You're all caught up"
                    : "Không có thông báo chưa đọc"
                  : isEn
                    ? "No notifications yet"
                    : "Chưa có thông báo nào"}
              </p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-ink-muted">
                {tab === "unread"
                  ? isEn
                    ? "All notifications have been read."
                    : "Bạn đã xem hết toàn bộ thông báo."
                  : isEn
                    ? "Alerts for budgets, savings goals, credit card due dates, and security will appear here."
                    : "Cảnh báo ngân sách, mục tiêu hoàn thành, hạn thẻ tín dụng và bảo mật sẽ hiển thị tại đây."}
              </p>
            </div>
          ) : (
            <div className="space-y-2 p-4">
              <ul className="space-y-2">
                {items.map((item) => {
                  const severityStyle =
                    SEVERITY_STYLES[item.severity] ?? SEVERITY_STYLES.info;
                  const Icon = getNotificationIcon(item.kind, item.severity);
                  const isUnread = item.status === "unread";

                  return (
                    <li key={item.id}>
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => handleItemClick(item)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleItemClick(item);
                          }
                        }}
                        className={[
                          "group relative flex w-full cursor-pointer items-start gap-3 rounded-none border p-3.5 text-left transition-colors duration-150",
                          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus",
                          isUnread
                            ? "border-brand-border border-l-[3px] border-l-brand-500 bg-brand-50/75 hover:bg-brand-50"
                            : "border-border-soft bg-shell hover:border-border hover:bg-surface",
                        ].join(" ")}
                      >
                        <span
                          className={[
                            "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-none border",
                            severityStyle.iconBg,
                          ].join(" ")}
                          aria-hidden="true"
                        >
                          <Icon className="size-4" strokeWidth={1.85} />
                        </span>

                        <div className="min-w-0 flex-1 pr-6">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {isUnread && (
                              <span
                                className="size-2 shrink-0 rounded-full bg-brand-500"
                                aria-label={isEn ? "Unread" : "Chưa đọc"}
                              />
                            )}
                            <p
                              className={[
                                "text-[13px] leading-snug",
                                isUnread
                                  ? "font-semibold text-ink-primary"
                                  : "font-medium text-ink-secondary",
                              ].join(" ")}
                            >
                              {item.title}
                            </p>
                          </div>

                          <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                            {item.body}
                          </p>

                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <Badge variant={severityStyle.badgeVariant} size="sm">
                              {isEn ? severityStyle.enLabel : severityStyle.viLabel}
                            </Badge>
                            <span className="text-[11px] text-ink-muted tabular-nums">
                              {formatDateTime(item.created_at)}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => handleDelete(e, item.id)}
                          disabled={deleteOne.isPending}
                          aria-label={isEn ? "Delete notification" : "Xóa thông báo"}
                          className="absolute right-2.5 top-2.5 inline-flex size-7 cursor-pointer items-center justify-center rounded-[7px] text-ink-muted opacity-70 transition-colors hover:bg-danger-bg hover:text-danger hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-border-focus"
                        >
                          <Trash2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {listQuery.hasNextPage && (
                <div className="pt-2 text-center">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => listQuery.fetchNextPage()}
                    disabled={listQuery.isFetchingNextPage}
                    className="w-full"
                  >
                    {listQuery.isFetchingNextPage ? (
                      <span className="inline-flex items-center gap-2">
                        <Spinner size="sm" />
                        <span>{isEn ? "Loading…" : "Đang tải…"}</span>
                      </span>
                    ) : isEn ? (
                      "Load more"
                    ) : (
                      "Tải thêm thông báo"
                    )}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>,
    document.body
  );
}

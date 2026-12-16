import { useState } from "react";
import { Bell } from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";
import { useUnreadNotificationCount } from "../hooks";
import NotificationDrawer from "./NotificationDrawer";

export default function NotificationBell({ variant = "icon", className = "" }) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [open, setOpen] = useState(false);

  const unreadQuery = useUnreadNotificationCount();
  const unreadCount = unreadQuery.data?.unread_count ?? 0;
  const badgeText = unreadCount > 99 ? "99+" : String(unreadCount);

  const ariaLabel =
    unreadCount > 0
      ? isEn
        ? `Notifications (${unreadCount} unread)`
        : `Thông báo (${unreadCount} chưa đọc)`
      : isEn
        ? "Notifications"
        : "Thông báo";

  return (
    <>
      {variant === "sidebar" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={ariaLabel}
          className={[
            "group flex w-full cursor-pointer items-center justify-between gap-3 rounded-full px-4 py-2.5 text-sm font-medium text-ink-secondary transition-colors duration-200 hover:bg-brand-50 hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600",
            className,
          ].join(" ")}
        >
          <span className="flex items-center gap-3">
            <Bell
              className="size-[19px] shrink-0 text-ink-muted transition-colors group-hover:text-brand-700"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>{isEn ? "Notifications" : "Thông báo"}</span>
          </span>
          {unreadCount > 0 && (
            <span className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-danger px-1.5 py-0.5 text-[11px] font-semibold leading-none text-white tabular-nums">
              {badgeText}
            </span>
          )}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={ariaLabel}
          className={[
            "relative inline-flex size-10 cursor-pointer items-center justify-center rounded-full bg-surface text-ink-secondary transition-colors duration-200 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600",
            className,
          ].join(" ")}
        >
          <Bell className="size-[19px]" strokeWidth={1.8} aria-hidden="true" />
          {unreadCount > 0 && (
            <span
              aria-hidden="true"
              className="absolute -right-0.5 -top-0.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-danger px-1 py-0.5 text-[10px] font-bold leading-none text-white ring-2 ring-shell tabular-nums"
            >
              {badgeText}
            </span>
          )}
        </button>
      )}

      <NotificationDrawer open={open} onClose={() => setOpen(false)} />
    </>
  );
}

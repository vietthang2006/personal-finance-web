import {
  ArrowLeftRight,
  FileUp,
  Globe,
  KeyRound,
  PieChart,
  RotateCcw,
  Shield,
  Smartphone,
  Target,
  Wallet,
} from "lucide-react";
import { Badge, Button, Modal, Spinner } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatDateTime } from "@/shared/lib/formatDate";
import { getAdminErrorMessage } from "../errorMessages";
import { useAdminUserDetail } from "../hooks";

export default function UserDetailModal({ userId, onClose }) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const detailQuery = useAdminUserDetail(userId, Boolean(userId));

  if (!userId) return null;

  const user = detailQuery.data;
  const resources = user?.resources ?? {};

  const resourceStats = [
    {
      label: isEn ? "Active sessions" : "Phiên đang hoạt động",
      value: resources.active_sessions,
      Icon: Smartphone,
    },
    {
      label: isEn ? "Accounts" : "Ví & Tài khoản",
      value: resources.accounts,
      Icon: Wallet,
    },
    {
      label: isEn ? "Transactions" : "Giao dịch",
      value: resources.transactions,
      Icon: ArrowLeftRight,
    },
    {
      label: isEn ? "Budgets" : "Ngân sách",
      value: resources.budgets,
      Icon: PieChart,
    },
    {
      label: isEn ? "Savings goals" : "Mục tiêu",
      value: resources.savings_goals,
      Icon: Target,
    },
    {
      label: isEn ? "Import batches" : "Lô sao kê",
      value: resources.import_batches,
      Icon: FileUp,
    },
  ];

  return (
    <Modal
      title={isEn ? "User Profile Details" : "Chi tiết tài khoản người dùng"}
      subtitle={user ? user.email : undefined}
      titleId="admin-user-detail-title"
      size="lg"
      onClose={onClose}
    >
      {detailQuery.isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Spinner size="md" />
        </div>
      ) : detailQuery.isError ? (
        <div className="py-8 text-center">
          <p className="text-sm font-medium text-danger">
            {getAdminErrorMessage(detailQuery.error, isEn)}
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-4"
            onClick={() => detailQuery.refetch()}
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span>{isEn ? "Retry" : "Thử lại"}</span>
          </Button>
        </div>
      ) : user ? (
        <div className="space-y-5">
          {/* Header badges */}
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={user.status === "active" ? "income" : "danger"}>
              {user.status === "active"
                ? isEn
                  ? "Active"
                  : "Hoạt động"
                : isEn
                  ? "Locked"
                  : "Đã khóa"}
            </Badge>
            {(user.roles ?? []).map((role) => (
              <Badge
                key={role}
                variant={role === "admin" ? "brand" : "neutral"}
                icon={role === "admin" ? <Shield strokeWidth={2} /> : null}
              >
                {role}
              </Badge>
            ))}
            <Badge
              variant={user.has_password ? "neutral" : "warning"}
              icon={<KeyRound strokeWidth={1.8} />}
            >
              {user.has_password
                ? isEn
                  ? "Password set"
                  : "Có mật khẩu"
                : isEn
                  ? "OAuth-only"
                  : "Chỉ OAuth"}
            </Badge>
          </div>

          {/* Basic info grid */}
          <div className="grid grid-cols-1 gap-3 rounded-[10px] border border-border-soft bg-surface p-4 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs text-ink-muted">{isEn ? "Full name" : "Họ tên"}</p>
              <p className="mt-0.5 font-medium text-ink-primary">
                {user.full_name || "—"}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-muted">Username</p>
              <p className="mt-0.5 font-mono text-xs font-medium text-ink-primary">
                @{user.username}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-muted">
                {isEn ? "Currency / Language" : "Tiền tệ / Ngôn ngữ"}
              </p>
              <p className="mt-0.5 font-medium text-ink-primary">
                {user.default_currency} · {user.language}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-muted">{isEn ? "Timezone" : "Múi giờ"}</p>
              <p className="mt-0.5 font-medium text-ink-primary">{user.timezone}</p>
            </div>
            <div>
              <p className="text-xs text-ink-muted">
                {isEn ? "Last login" : "Đăng nhập gần nhất"}
              </p>
              <p className="mt-0.5 text-xs font-medium text-ink-primary tabular-nums">
                {user.last_login_at ? formatDateTime(user.last_login_at) : "—"}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-muted">{isEn ? "Created at" : "Ngày tạo"}</p>
              <p className="mt-0.5 text-xs font-medium text-ink-primary tabular-nums">
                {formatDateTime(user.created_at)}
              </p>
            </div>
          </div>

          {/* OAuth Providers */}
          <div className="rounded-[10px] border border-border-soft p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
              <Globe className="size-3.5" aria-hidden="true" />
              <span>{isEn ? "Linked OAuth Providers" : "Phương thức OAuth đã liên kết"}</span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {Array.isArray(user.oauth_providers) && user.oauth_providers.length > 0 ? (
                user.oauth_providers.map((provider) => (
                  <Badge key={provider} variant="brand" size="md">
                    {provider}
                  </Badge>
                ))
              ) : (
                <span className="text-xs text-ink-muted">
                  {isEn ? "No external OAuth provider linked." : "Chưa liên kết OAuth ngoài."}
                </span>
              )}
            </div>
          </div>

          {/* Resource summary */}
          <div>
            <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
              {isEn ? "Owned Resources" : "Thống kê tài nguyên sở hữu"}
            </p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {resourceStats.map(({ label, value, Icon }) => (
                <div
                  key={label}
                  className="flex items-center justify-between gap-2 rounded-[10px] border border-border-soft bg-surface px-3.5 py-3"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Icon
                      className="size-4 shrink-0 text-brand-700"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span className="truncate text-xs text-ink-secondary">{label}</span>
                  </div>
                  <span className="text-sm font-semibold text-ink-primary tabular-nums">
                    {value ?? 0}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <Button variant="secondary" size="sm" onClick={onClose}>
              {isEn ? "Close" : "Đóng"}
            </Button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

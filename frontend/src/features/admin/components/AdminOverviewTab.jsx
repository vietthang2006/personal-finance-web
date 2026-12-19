import {
  ArrowLeftRight,
  FileUp,
  Lock,
  PieChart,
  RotateCcw,
  ShieldAlert,
  Target,
  UserPlus,
  Wallet,
} from "lucide-react";
import { Badge, Button, Card } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { getAdminErrorMessage } from "../errorMessages";
import { useAdminOverview } from "../hooks";

function formatNumber(val, lang) {
  return new Intl.NumberFormat(lang === "en" ? "en-US" : "vi-VN").format(
    Number(val ?? 0)
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Card key={i} padding="md" className="min-h-[132px]">
            <div className="space-y-3">
              <div className="h-3.5 w-28 rounded-[10px] skeleton-shimmer" />
              <div className="h-8 w-20 rounded-[10px] skeleton-shimmer" />
              <div className="h-3 w-36 rounded-[10px] skeleton-shimmer" />
            </div>
          </Card>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card padding="md" className="min-h-[200px] lg:col-span-7">
          <div className="h-40 w-full rounded-[10px] skeleton-shimmer" />
        </Card>
        <Card padding="md" className="min-h-[200px] lg:col-span-5">
          <div className="h-40 w-full rounded-[10px] skeleton-shimmer" />
        </Card>
      </div>
    </div>
  );
}

export default function AdminOverviewTab({ onForbidden }) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const overviewQuery = useAdminOverview();

  if (overviewQuery.error?.status === 403 && onForbidden) {
    onForbidden();
  }

  if (overviewQuery.isLoading) {
    return <OverviewSkeleton />;
  }

  if (overviewQuery.isError) {
    return (
      <Card padding="md" className="text-center">
        <p className="text-sm font-medium text-danger">
          {getAdminErrorMessage(overviewQuery.error, isEn)}
        </p>
        <Button
          variant="secondary"
          size="sm"
          className="mt-4"
          onClick={() => overviewQuery.refetch()}
        >
          <RotateCcw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>{isEn ? "Retry" : "Thử lại"}</span>
        </Button>
      </Card>
    );
  }

  const users = overviewQuery.data?.users ?? {};
  const resources = overviewQuery.data?.resources ?? {};
  const security = overviewQuery.data?.security_last_24h ?? {};

  const resourceItems = [
    {
      key: "accounts",
      label: isEn ? "Wallets & Accounts" : "Ví & Tài khoản",
      value: resources.accounts,
      Icon: Wallet,
      tone: "bg-brand-100 text-brand-700",
    },
    {
      key: "transactions",
      label: isEn ? "Transactions" : "Giao dịch",
      value: resources.transactions,
      Icon: ArrowLeftRight,
      tone: "bg-transfer-bg text-transfer",
    },
    {
      key: "budgets",
      label: isEn ? "Budgets" : "Ngân sách",
      value: resources.budgets,
      Icon: PieChart,
      tone: "bg-income-bg text-income",
    },
    {
      key: "savings_goals",
      label: isEn ? "Savings Goals" : "Mục tiêu tiết kiệm",
      value: resources.savings_goals,
      Icon: Target,
      tone: "bg-warning-bg text-warning",
    },
    {
      key: "import_batches",
      label: isEn ? "Import Batches" : "Lô nhập sao kê",
      value: resources.import_batches,
      Icon: FileUp,
      tone: "bg-brand-50 text-ink-secondary",
    },
  ];

  const hasLockedUsers = Number(users.locked ?? 0) > 0;
  const hasFailedLogins = Number(security.failed_logins ?? 0) > 0;
  const hasTempLockouts = Number(security.temp_lockouts ?? 0) > 0;
  const hasSecurityAlert = hasFailedLogins || hasTempLockouts;

  return (
    <div className="space-y-6">
      {/* Uniform neutral KPI cards — highlight only real alerts when > 0 */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card padding="md">
          <p className="text-[13px] font-medium text-ink-secondary">
            {isEn ? "Total users" : "Tổng người dùng"}
          </p>
          <p className="mt-2.5 text-3xl font-semibold tracking-tight text-ink-primary tabular-nums">
            {formatNumber(users.total, lang)}
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-[13px] text-ink-secondary tabular-nums">
            <UserPlus className="size-3.5 text-ink-muted" aria-hidden="true" />
            <span>
              +{formatNumber(users.new_last_7_days, lang)}{" "}
              {isEn ? "in 7d" : "7 ngày"} · +
              {formatNumber(users.new_last_30_days, lang)}{" "}
              {isEn ? "in 30d" : "30 ngày"}
            </span>
          </p>
        </Card>

        <Card padding="md">
          <p className="text-[13px] font-medium text-ink-secondary">
            {isEn ? "Active users" : "Đang hoạt động"}
          </p>
          <p className="mt-2.5 text-3xl font-semibold tracking-tight text-ink-primary tabular-nums">
            {formatNumber(users.active, lang)}
          </p>
          <p className="mt-2 text-[13px] text-ink-secondary">
            {isEn ? "Accounts with active status" : "Tài khoản đang hoạt động"}
          </p>
        </Card>

        <Card
          tint={hasLockedUsers ? "peach" : "default"}
          padding="md"
        >
          <p className="text-[13px] font-medium text-ink-secondary">
            {isEn ? "Locked users" : "Tài khoản bị khóa"}
          </p>
          <p
            className={[
              "mt-2.5 text-3xl font-semibold tracking-tight tabular-nums",
              hasLockedUsers ? "text-expense" : "text-ink-primary",
            ].join(" ")}
          >
            {formatNumber(users.locked, lang)}
          </p>
          <p className="mt-2 text-[13px] text-ink-secondary">
            {hasLockedUsers
              ? isEn
                ? "Suspended or locked accounts"
                : "Tài khoản đang bị tạm khóa"
              : isEn
                ? "No accounts currently locked"
                : "Không có tài khoản nào bị khóa"}
          </p>
        </Card>

        <Card padding="md">
          <p className="text-[13px] font-medium text-ink-secondary">
            {isEn ? "Administrators" : "Quản trị viên"}
          </p>
          <p className="mt-2.5 text-3xl font-semibold tracking-tight text-ink-primary tabular-nums">
            {formatNumber(users.admins, lang)}
          </p>
          <p className="mt-2 text-[13px] text-ink-secondary">
            {isEn ? "Users with admin privileges" : "Tài khoản có quyền quản trị"}
          </p>
        </Card>
      </div>

      {/* Hàng 2: Tài nguyên hệ thống & Cảnh báo bảo mật 24h */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card padding="md" className="lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-ink-primary">
                {isEn ? "System Resources" : "Thống kê tài nguyên hệ thống"}
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                {isEn
                  ? "Aggregate counts only — personal transaction details are never exposed."
                  : "Số liệu tổng hợp toàn hệ thống — không đọc chi tiết giao dịch cá nhân."}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {resourceItems.map(({ key, label, value, Icon, tone }) => (
              <div
                key={key}
                className="flex items-center justify-between gap-3 rounded-[10px] border border-border-soft bg-shell px-4 py-3.5"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex size-9 shrink-0 items-center justify-center rounded-[10px] border border-border-soft ${tone}`}
                    aria-hidden="true"
                  >
                    <Icon className="size-4" strokeWidth={1.8} />
                  </span>
                  <span className="text-sm font-medium text-ink-secondary">
                    {label}
                  </span>
                </div>
                <span className="text-lg font-semibold text-ink-primary tabular-nums">
                  {formatNumber(value, lang)}
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card padding="md" className="lg:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-ink-primary">
                {isEn ? "Security Alerts (Last 24h)" : "Cảnh báo bảo mật (24h qua)"}
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                {isEn
                  ? "Authentication anomalies recorded in audit logs."
                  : "Sự kiện đăng nhập bất thường ghi nhận trong audit logs."}
              </p>
            </div>
            <Badge variant={hasSecurityAlert ? "warning" : "income"}>
              {hasSecurityAlert
                ? isEn
                  ? "Attention"
                  : "Cần theo dõi"
                : isEn
                  ? "Normal"
                  : "Ổn định"}
            </Badge>
          </div>

          <div className="space-y-3">
            <div
              title="LOGIN_FAILED"
              className="flex items-center justify-between gap-3 rounded-[12px] border border-border-soft bg-surface-2 px-4 py-3.5"
            >
              <div className="flex items-center gap-3">
                <ShieldAlert
                  className={`size-4.5 shrink-0 ${hasFailedLogins ? "text-warning" : "text-ink-muted"}`}
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-medium text-ink-primary">
                    {isEn ? "Failed logins" : "Đăng nhập thất bại"}
                  </p>
                  <p className="text-xs text-ink-muted">
                    {isEn ? "Last 24 hours" : "Trong 24 giờ qua"}
                  </p>
                </div>
              </div>
              <span
                className={[
                  "text-2xl font-semibold tabular-nums",
                  hasFailedLogins ? "text-warning" : "text-ink-primary",
                ].join(" ")}
              >
                {formatNumber(security.failed_logins, lang)}
              </span>
            </div>

            <div
              title="ACCOUNT_TEMP_LOCKED"
              className="flex items-center justify-between gap-3 rounded-[12px] border border-border-soft bg-surface-2 px-4 py-3.5"
            >
              <div className="flex items-center gap-3">
                <Lock
                  className={`size-4.5 shrink-0 ${hasTempLockouts ? "text-danger" : "text-ink-muted"}`}
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-medium text-ink-primary">
                    {isEn ? "Temporary lockouts" : "Tạm khóa do sai mật khẩu"}
                  </p>
                  <p className="text-xs text-ink-muted">
                    {isEn ? "Repeated wrong passwords" : "Sai mật khẩu nhiều lần"}
                  </p>
                </div>
              </div>
              <span
                className={[
                  "text-2xl font-semibold tabular-nums",
                  hasTempLockouts ? "text-danger" : "text-ink-primary",
                ].join(" ")}
              >
                {formatNumber(security.temp_lockouts, lang)}
              </span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

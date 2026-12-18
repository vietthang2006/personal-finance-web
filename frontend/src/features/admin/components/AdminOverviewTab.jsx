import {
  ArrowLeftRight,
  FileUp,
  Lock,
  PieChart,
  RotateCcw,
  Shield,
  ShieldAlert,
  Target,
  UserCheck,
  UserPlus,
  Users,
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
              <div className="h-3.5 w-28 rounded-full skeleton-shimmer" />
              <div className="h-8 w-20 rounded-xl skeleton-shimmer" />
              <div className="h-3 w-36 rounded-full skeleton-shimmer" />
            </div>
          </Card>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card padding="md" className="min-h-[200px] lg:col-span-7">
          <div className="h-40 w-full rounded-2xl skeleton-shimmer" />
        </Card>
        <Card padding="md" className="min-h-[200px] lg:col-span-5">
          <div className="h-40 w-full rounded-2xl skeleton-shimmer" />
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

  const hasSecurityAlert =
    Number(security.failed_logins ?? 0) > 0 ||
    Number(security.temp_lockouts ?? 0) > 0;

  return (
    <div className="space-y-6">
      {/* KPI Người dùng */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card tint="lavender" decorative padding="md">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] font-medium text-ink-secondary">
              {isEn ? "Total users" : "Tổng người dùng"}
            </p>
            <span className="flex size-10 items-center justify-center rounded-full bg-shell/85 text-brand-700 shadow-2xs">
              <Users className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-ink-primary tabular-nums">
            {formatNumber(users.total, lang)}
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-secondary tabular-nums">
            <UserPlus className="size-3.5 text-brand-700" aria-hidden="true" />
            <span>
              +{formatNumber(users.new_last_7_days, lang)}{" "}
              {isEn ? "in 7d" : "7 ngày"} · +
              {formatNumber(users.new_last_30_days, lang)}{" "}
              {isEn ? "in 30d" : "30 ngày"}
            </span>
          </p>
        </Card>

        <Card tint="mint" decorative padding="md">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] font-medium text-ink-secondary">
              {isEn ? "Active users" : "Đang hoạt động"}
            </p>
            <span className="flex size-10 items-center justify-center rounded-full bg-shell/85 text-income shadow-2xs">
              <UserCheck className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-income tabular-nums">
            {formatNumber(users.active, lang)}
          </p>
          <p className="mt-2 text-xs text-ink-secondary">
            {isEn ? "Accounts with active status" : "Tài khoản trạng thái hoạt động"}
          </p>
        </Card>

        <Card tint="peach" decorative padding="md">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] font-medium text-ink-secondary">
              {isEn ? "Locked users" : "Tài khoản bị khóa"}
            </p>
            <span className="flex size-10 items-center justify-center rounded-full bg-shell/85 text-expense shadow-2xs">
              <Lock className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-expense tabular-nums">
            {formatNumber(users.locked, lang)}
          </p>
          <p className="mt-2 text-xs text-ink-secondary">
            {isEn ? "Suspended or locked accounts" : "Tài khoản đang bị tạm khóa"}
          </p>
        </Card>

        <Card tint="violet" decorative padding="md">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] font-medium text-ink-secondary">
              {isEn ? "Administrators" : "Quản trị viên"}
            </p>
            <span className="flex size-10 items-center justify-center rounded-full bg-shell/85 text-brand-700 shadow-2xs">
              <Shield className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-ink-primary tabular-nums">
            {formatNumber(users.admins, lang)}
          </p>
          <p className="mt-2 text-xs text-ink-secondary">
            {isEn ? "Users with admin privileges" : "Tài khoản có quyền admin"}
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
                className="flex items-center justify-between gap-3 rounded-2xl bg-shell px-4 py-3.5"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex size-9 shrink-0 items-center justify-center rounded-full ${tone}`}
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
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-shell px-4 py-4">
              <div className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-warning-bg text-warning">
                  <ShieldAlert className="size-[18px]" strokeWidth={1.8} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-medium text-ink-primary">
                    {isEn ? "Failed logins" : "Đăng nhập thất bại"}
                  </p>
                  <p className="font-mono text-[11px] text-ink-muted">LOGIN_FAILED</p>
                </div>
              </div>
              <span className="text-2xl font-semibold text-warning tabular-nums">
                {formatNumber(security.failed_logins, lang)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-2xl bg-shell px-4 py-4">
              <div className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-danger-bg text-danger">
                  <Lock className="size-[18px]" strokeWidth={1.8} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-medium text-ink-primary">
                    {isEn ? "Temporary lockouts" : "Tạm khóa do sai mật khẩu"}
                  </p>
                  <p className="font-mono text-[11px] text-ink-muted">
                    ACCOUNT_TEMP_LOCKED
                  </p>
                </div>
              </div>
              <span className="text-2xl font-semibold text-danger tabular-nums">
                {formatNumber(security.temp_lockouts, lang)}
              </span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

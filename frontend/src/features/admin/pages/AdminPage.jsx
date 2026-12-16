import { useCallback, useRef, useState } from "react";
import { FileText, FolderTree, LayoutDashboard, Shield, Users } from "lucide-react";
import { useAuth } from "@/features/auth";
import { ErrorState, SegmentedControl } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import AdminAuditLogsTab from "../components/AdminAuditLogsTab";
import AdminCategoriesTab from "../components/AdminCategoriesTab";
import AdminOverviewTab from "../components/AdminOverviewTab";
import AdminUsersTab from "../components/AdminUsersTab";

const TABS = [
  { id: "overview", viLabel: "Tổng quan", enLabel: "Overview", Icon: LayoutDashboard },
  { id: "users", viLabel: "Người dùng", enLabel: "Users", Icon: Users },
  { id: "categories", viLabel: "Danh mục hệ thống", enLabel: "Categories", Icon: FolderTree },
  { id: "audit-logs", viLabel: "Nhật ký kiểm toán", enLabel: "Audit Logs", Icon: FileText },
];

export default function AdminPage() {
  const { checkSession } = useAuth();
  const { lang } = useI18n();
  const isEn = lang === "en";

  const [activeTab, setActiveTab] = useState("overview");
  const [forbidden, setForbidden] = useState(false);
  const syncingRef = useRef(false);

  const handleForbidden = useCallback(() => {
    setForbidden(true);
    if (!syncingRef.current && checkSession) {
      syncingRef.current = true;
      checkSession().finally(() => {
        syncingRef.current = false;
      });
    }
  }, [checkSession]);

  if (forbidden) {
    return (
      <ErrorState
        message={
          isEn
            ? "You do not have permission to access the Admin Console."
            : "Bạn không có quyền truy cập trang Quản trị hệ thống."
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-brand-gradient text-white shadow-glow">
              <Shield className="size-5" strokeWidth={1.85} aria-hidden="true" />
            </span>
            <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.015em] text-ink-primary sm:text-[30px]">
              {isEn ? "System Administration" : "Quản trị hệ thống"}
            </h1>
          </div>
          <p className="mt-1.5 text-[13px] text-ink-muted">
            {isEn
              ? "Monitor system KPIs, manage users & sessions, configure default categories, and inspect audit logs."
              : "Theo dõi KPI toàn hệ thống, quản lý người dùng & phiên đăng nhập, danh mục mặc định và nhật ký kiểm toán."}
          </p>
        </div>

        <SegmentedControl
          size="md"
          options={TABS.map((tab) => ({
            value: tab.id,
            label: isEn ? tab.enLabel : tab.viLabel,
          }))}
          value={activeTab}
          onChange={setActiveTab}
          ariaLabel={isEn ? "Admin sections" : "Phân mục quản trị"}
        />
      </header>

      <div>
        {activeTab === "overview" && (
          <AdminOverviewTab onForbidden={handleForbidden} />
        )}
        {activeTab === "users" && (
          <AdminUsersTab onForbidden={handleForbidden} />
        )}
        {activeTab === "categories" && (
          <AdminCategoriesTab onForbidden={handleForbidden} />
        )}
        {activeTab === "audit-logs" && (
          <AdminAuditLogsTab onForbidden={handleForbidden} />
        )}
      </div>
    </div>
  );
}

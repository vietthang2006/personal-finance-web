import { useCallback, useRef, useState } from "react";
import { useAuth } from "@/features/auth";
import {
  ErrorState,
  PageContainer,
  PageHeader,
  SegmentedControl,
} from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import AdminAuditLogsTab from "../components/AdminAuditLogsTab";
import AdminCategoriesTab from "../components/AdminCategoriesTab";
import AdminOverviewTab from "../components/AdminOverviewTab";
import AdminUsersTab from "../components/AdminUsersTab";

const TABS = [
  { id: "overview", viLabel: "Tổng quan", enLabel: "Overview" },
  { id: "users", viLabel: "Người dùng", enLabel: "Users" },
  { id: "categories", viLabel: "Danh mục hệ thống", enLabel: "Categories" },
  { id: "audit-logs", viLabel: "Nhật ký kiểm toán", enLabel: "Audit Logs" },
];

export default function AdminPage() {
  const { checkSession } = useAuth();
  const { lang, t } = useI18n();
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
      <PageContainer>
        <ErrorState
          message={
            isEn
              ? "You do not have permission to access the Admin Console."
              : "Bạn không có quyền truy cập trang Quản trị."
          }
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer as="section" className="space-y-6">
      <PageHeader
        title={t("nav.admin")}
        subtitle={
          isEn
            ? "Manage users, system categories, and audit logs."
            : "Quản lý người dùng, danh mục mặc định và nhật ký kiểm toán."
        }
        tabs={
          <SegmentedControl
            size="sm"
            options={TABS.map((tab) => ({
              value: tab.id,
              label: isEn ? tab.enLabel : tab.viLabel,
            }))}
            value={activeTab}
            onChange={setActiveTab}
            ariaLabel={isEn ? "Admin sections" : "Phân mục quản trị"}
          />
        }
      />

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
    </PageContainer>
  );
}

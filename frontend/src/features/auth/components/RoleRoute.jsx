import { Outlet } from "react-router-dom";
import { ErrorState } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { useAuth } from "../authContext";

export default function RoleRoute({ role }) {
  const { user } = useAuth();
  const { lang } = useI18n();
  if (!user?.roles?.includes(role)) {
    return (
      <ErrorState
        message={
          lang === "en"
            ? "You do not have permission to access this page"
            : "Bạn không có quyền truy cập trang này"
        }
      />
    );
  }
  return <Outlet />;
}
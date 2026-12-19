import { createBrowserRouter } from "react-router-dom";
import AuthLayout from "@/app/layouts/AuthLayout";
import AppLayout from "@/app/layouts/AppLayout";
import { PlaceholderPage } from "@/shared/components";
import { authRoutes, passwordRoutes, GuestRoute, ProtectedRoute, RoleRoute } from "@/features/auth";
import { landingRoutes } from "@/features/landing";
import { profileRoutes } from "@/features/profile";
import { dashboardRoutes } from "@/features/dashboard";
import { accountsRoutes } from "@/features/accounts";
import { transactionsRoutes } from "@/features/transactions";
import { importsRoutes } from "@/features/imports";
import { budgetsRoutes } from "@/features/budgets";
import { goalsRoutes } from "@/features/goals";
import { reportsRoutes } from "@/features/reports";
import { loansRoutes } from "@/features/loans";
import { investmentsRoutes } from "@/features/investments";
import { adminRoutes } from "@/features/admin";
import DesignSystemPage from "@/features/design-system/DesignSystemPage";

export const router = createBrowserRouter([
  // 0. Trang chủ giới thiệu sản phẩm (public, thuần Frontend)
  ...landingRoutes,
  { path: "/design-system", element: <DesignSystemPage /> },

  // 1. Chỉ dành cho người CHƯA đăng nhập (Đăng nhập, Đăng ký)
  {
    element: <GuestRoute />,
    children: [
      { element: <AuthLayout />, children: authRoutes }
    ],
  },

  // 2. Bất kỳ ai cũng truy cập được (Quên mật khẩu, Đặt lại mật khẩu)
  // Không nằm trong GuestRoute để người đang đăng nhập lỡ bấm vào link vẫn xem được
  {
    element: <AuthLayout />,
    children: passwordRoutes,
  },

  // 3. Chỉ dành cho người ĐÃ đăng nhập
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          ...dashboardRoutes,
          ...accountsRoutes,
          ...transactionsRoutes,
          ...importsRoutes,
          ...budgetsRoutes,
          ...goalsRoutes,
          ...reportsRoutes,
          ...loansRoutes,
          ...investmentsRoutes,

          // Các trang hồ sơ, đổi mật khẩu
          ...profileRoutes,

          // Chỉ dành cho role admin
          {
            element: <RoleRoute role="admin" />,
            children: adminRoutes,
          },
        ],
      },
    ],
  },

  // 4. Trang 404
  { path: "*", element: <PlaceholderPage title="Không tìm thấy trang" /> },
]);

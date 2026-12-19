import { useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Lock,
  LogOut,
  RotateCcw,
  Search,
  Shield,
  ShieldOff,
  Unlock,
} from "lucide-react";
import { useAuth } from "@/features/auth";
import { Badge, Button, Card, Input, Select } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatDateTime } from "@/shared/lib/formatDate";
import { getAdminErrorMessage } from "../errorMessages";
import {
  useAdminUsers,
  useRevokeAdminUserSessions,
  useUpdateAdminUserRoles,
  useUpdateAdminUserStatus,
} from "../hooks";
import UserActionConfirmModal from "./UserActionConfirmModal";
import UserDetailModal from "./UserDetailModal";

const PAGE_LIMIT = 20;

export default function AdminUsersTab({ onForbidden }) {
  const { user: currentUser } = useAuth();
  const { lang } = useI18n();
  const isEn = lang === "en";

  const [searchInput, setSearchInput] = useState("");
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [offset, setOffset] = useState(0);

  const [detailUserId, setDetailUserId] = useState(null);
  const [pendingAction, setPendingAction] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const usersQuery = useAdminUsers({
    q: q || undefined,
    status: statusFilter || undefined,
    role: roleFilter || undefined,
    offset,
    limit: PAGE_LIMIT,
  });

  const updateStatus = useUpdateAdminUserStatus();
  const updateRoles = useUpdateAdminUserRoles();
  const revokeSessions = useRevokeAdminUserSessions();

  if (usersQuery.error?.status === 403 && onForbidden) {
    onForbidden();
  }

  const items = usersQuery.data?.items ?? [];
  const total = usersQuery.data?.total ?? 0;
  const pageStart = total === 0 ? 0 : offset + 1;
  const pageEnd = Math.min(offset + PAGE_LIMIT, total);
  const hasPrev = offset > 0;
  const hasNext = offset + PAGE_LIMIT < total;

  function handleSearchSubmit(e) {
    e.preventDefault();
    setQ(searchInput.trim());
    setOffset(0);
  }

  function openAction(type, user) {
    setActionError(null);
    setFeedback(null);
    setPendingAction({ type, user });
  }

  async function handleConfirmAction({ reason }) {
    if (!pendingAction) return;
    const { type, user } = pendingAction;
    setActionError(null);

    try {
      let res;
      if (type === "lock" || type === "unlock") {
        res = await updateStatus.mutateAsync({
          userId: user.id,
          status: type === "lock" ? "locked" : "active",
          reason,
        });
        const revoked = res?.revoked_sessions ?? 0;
        setFeedback(
          type === "lock"
            ? isEn
              ? `Locked ${user.email}. Revoked ${revoked} active session(s).`
              : `Đã khóa tài khoản ${user.email}. Thu hồi ${revoked} phiên đăng nhập.`
            : isEn
              ? `Unlocked ${user.email}.`
              : `Đã mở khóa tài khoản ${user.email}.`
        );
      } else if (type === "promote" || type === "demote") {
        const nextRoles = type === "promote" ? ["user", "admin"] : ["user"];
        res = await updateRoles.mutateAsync({
          userId: user.id,
          roles: nextRoles,
        });
        const revoked = res?.revoked_sessions ?? 0;
        setFeedback(
          type === "promote"
            ? isEn
              ? `Granted admin role to ${user.email}.`
              : `Đã cấp quyền admin cho ${user.email}.`
            : isEn
              ? `Removed admin role from ${user.email}. Revoked ${revoked} active session(s).`
              : `Đã gỡ quyền admin của ${user.email}. Thu hồi ${revoked} phiên đăng nhập.`
        );
      } else if (type === "revoke") {
        res = await revokeSessions.mutateAsync(user.id);
        const revoked = res?.revoked_sessions ?? 0;
        setFeedback(
          isEn
            ? `Revoked ${revoked} active session(s) for ${user.email}.`
            : `Đã đăng xuất cưỡng bức ${revoked} phiên hoạt động của ${user.email}.`
        );
      }
      setPendingAction(null);
    } catch (err) {
      if (err?.status === 403 && onForbidden) onForbidden();
      setActionError(getAdminErrorMessage(err, isEn));
    }
  }

  const isMutating =
    updateStatus.isPending || updateRoles.isPending || revokeSessions.isPending;

  return (
    <div className="space-y-4">
      {/* Bộ lọc & Tìm kiếm */}
      <Card padding="sm">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-wrap items-end gap-3"
        >
          <div className="min-w-[220px] flex-1">
            <Input
              placeholder={
                isEn
                  ? "Search by email, username, or full name..."
                  : "Tìm theo email, username hoặc họ tên..."
              }
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              containerClassName="mb-0"
            />
          </div>

          <Select
            size="md"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setOffset(0);
            }}
            aria-label={isEn ? "Filter by status" : "Lọc trạng thái"}
            containerClassName="w-40"
          >
            <option value="">{isEn ? "All statuses" : "Mọi trạng thái"}</option>
            <option value="active">{isEn ? "Active" : "Hoạt động"}</option>
            <option value="locked">{isEn ? "Locked" : "Đã khóa"}</option>
          </Select>

          <Select
            size="md"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setOffset(0);
            }}
            aria-label={isEn ? "Filter by role" : "Lọc vai trò"}
            containerClassName="w-36"
          >
            <option value="">{isEn ? "All roles" : "Mọi vai trò"}</option>
            <option value="user">User</option>
            <option value="admin">Admin</option>
          </Select>

          <Button type="submit" variant="primary" size="md">
            <Search className="size-4" aria-hidden="true" />
            <span>{isEn ? "Search" : "Tìm"}</span>
          </Button>
        </form>
      </Card>

      {feedback && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-[10px] border border-income-border border-l-4 border-l-income bg-income-bg px-4 py-3 text-sm font-medium text-income"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            <span>{feedback}</span>
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs underline"
          >
            {isEn ? "Dismiss" : "Đóng"}
          </button>
        </div>
      )}

      {/* Bảng danh sách user */}
      <Card padding="none" className="overflow-hidden">
        {usersQuery.isLoading ? (
          <div className="space-y-3 p-5" aria-busy="true">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 w-full rounded-[10px] skeleton-shimmer" />
            ))}
          </div>
        ) : usersQuery.isError ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-danger">
              {getAdminErrorMessage(usersQuery.error, isEn)}
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-4"
              onClick={() => usersQuery.refetch()}
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>{isEn ? "Retry" : "Thử lại"}</span>
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-ink-muted">
            {isEn ? "No matching users found." : "Không tìm thấy người dùng phù hợp."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-border-soft bg-surface/60 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  <th className="px-5 py-3.5">{isEn ? "User" : "Người dùng"}</th>
                  <th className="px-4 py-3.5">{isEn ? "Status" : "Trạng thái"}</th>
                  <th className="px-4 py-3.5">{isEn ? "Roles" : "Vai trò"}</th>
                  <th className="px-4 py-3.5">
                    {isEn ? "Last login" : "Đăng nhập cuối"}
                  </th>
                  <th className="px-5 py-3.5 text-right">
                    {isEn ? "Actions" : "Thao tác"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-soft">
                {items.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  const isAdmin = Array.isArray(u.roles) && u.roles.includes("admin");
                  const isLocked = u.status === "locked";

                  return (
                    <tr
                      key={u.id}
                      className="transition-colors hover:bg-surface/60"
                    >
                      <td className="px-5 py-3.5">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="truncate font-semibold text-ink-primary">
                              {u.full_name || u.username}
                            </p>
                            {isSelf && (
                              <Badge variant="brand" size="sm">
                                {isEn ? "You" : "Bạn"}
                              </Badge>
                            )}
                          </div>
                          <p className="truncate text-xs text-ink-muted">
                            {u.email} · @{u.username}
                          </p>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <Badge variant={isLocked ? "danger" : "income"}>
                          {isLocked
                            ? isEn
                              ? "Locked"
                              : "Đã khóa"
                            : isEn
                              ? "Active"
                              : "Hoạt động"}
                        </Badge>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1.5">
                          {(u.roles ?? []).map((r) => (
                            <Badge
                              key={r}
                              variant={r === "admin" ? "brand" : "neutral"}
                            >
                              {r}
                            </Badge>
                          ))}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-xs text-ink-muted tabular-nums">
                        {u.last_login_at ? formatDateTime(u.last_login_at) : "—"}
                      </td>

                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailUserId(u.id)}
                            title={isEn ? "View details" : "Xem chi tiết"}
                            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-[8px] border border-border bg-surface text-ink-secondary transition-colors hover:border-border-strong hover:bg-brand-50 hover:text-brand-700"
                          >
                            <Eye className="size-4" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() =>
                              openAction(isLocked ? "unlock" : "lock", u)
                            }
                            title={
                              isSelf
                                ? isEn
                                  ? "You cannot lock your own account"
                                  : "Không thể tự khóa tài khoản của chính mình"
                                : isLocked
                                  ? isEn
                                    ? "Unlock account"
                                    : "Mở khóa tài khoản"
                                  : isEn
                                    ? "Lock account"
                                    : "Khóa tài khoản"
                            }
                            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-[8px] border border-border bg-surface text-ink-secondary transition-colors hover:border-warning-border hover:bg-warning-bg hover:text-warning disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            {isLocked ? (
                              <Unlock className="size-4" aria-hidden="true" />
                            ) : (
                              <Lock className="size-4" aria-hidden="true" />
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() =>
                              openAction(isAdmin ? "demote" : "promote", u)
                            }
                            title={
                              isSelf
                                ? isEn
                                  ? "You cannot remove your own admin role"
                                  : "Không thể tự gỡ quyền admin của chính mình"
                                : isAdmin
                                  ? isEn
                                    ? "Remove admin role"
                                    : "Gỡ quyền admin"
                                  : isEn
                                    ? "Grant admin role"
                                    : "Cấp quyền admin"
                            }
                            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-[8px] border border-border bg-surface text-ink-secondary transition-colors hover:border-border-strong hover:bg-brand-100 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-35"
                          >
                            {isAdmin ? (
                              <ShieldOff className="size-4" aria-hidden="true" />
                            ) : (
                              <Shield className="size-4" aria-hidden="true" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => openAction("revoke", u)}
                            title={
                              isEn
                                ? "Force logout all devices"
                                : "Đăng xuất cưỡng bức toàn bộ thiết bị"
                            }
                            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-[8px] border border-border bg-surface text-ink-secondary transition-colors hover:border-danger-border hover:bg-danger-bg hover:text-danger"
                          >
                            <LogOut className="size-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-soft px-5 py-3 text-xs text-ink-muted tabular-nums">
            <span>
              {isEn
                ? `Showing ${pageStart}–${pageEnd} of ${total} users`
                : `Hiển thị ${pageStart}–${pageEnd} / ${total} người dùng`}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={!hasPrev}
                onClick={() => setOffset(Math.max(0, offset - PAGE_LIMIT))}
              >
                <ChevronLeft className="size-3.5" aria-hidden="true" />
                <span>{isEn ? "Prev" : "Trước"}</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={!hasNext}
                onClick={() => setOffset(offset + PAGE_LIMIT)}
              >
                <span>{isEn ? "Next" : "Sau"}</span>
                <ChevronRight className="size-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      <UserDetailModal
        userId={detailUserId}
        onClose={() => setDetailUserId(null)}
      />

      <UserActionConfirmModal
        action={pendingAction}
        isPending={isMutating}
        errorMessage={actionError}
        onConfirm={handleConfirmAction}
        onClose={() => {
          setPendingAction(null);
          setActionError(null);
        }}
      />
    </div>
  );
}

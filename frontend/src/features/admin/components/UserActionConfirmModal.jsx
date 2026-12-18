import { useState } from "react";
import { Button, FormError, Input, Modal } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";

/**
 * Hộp thoại xác nhận bắt buộc cho các thao tác quản trị user:
 * - action.type === "lock" | "unlock"
 * - action.type === "promote" | "demote"
 * - action.type === "revoke"
 */
export default function UserActionConfirmModal({
  action,
  isPending,
  errorMessage,
  onConfirm,
  onClose,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [reason, setReason] = useState("");

  if (!action) return null;

  const { type, user } = action;
  const userLabel = `${user.full_name || user.username} (${user.email})`;

  const config = {
    lock: {
      title: isEn ? "Lock user account" : "Khóa tài khoản người dùng",
      description: isEn
        ? `Locking ${userLabel} will immediately revoke all active sessions and prevent login.`
        : `Khóa tài khoản ${userLabel} sẽ thu hồi tức thời toàn bộ phiên đăng nhập hiện có và chặn truy cập mới.`,
      confirmLabel: isEn ? "Lock account" : "Xác nhận khóa",
      variant: "danger",
      showReason: true,
    },
    unlock: {
      title: isEn ? "Unlock user account" : "Mở khóa tài khoản người dùng",
      description: isEn
        ? `Re-enable active access for ${userLabel}.`
        : `Khôi phục trạng thái hoạt động cho tài khoản ${userLabel}.`,
      confirmLabel: isEn ? "Unlock account" : "Xác nhận mở khóa",
      variant: "primary",
      showReason: true,
    },
    promote: {
      title: isEn ? "Grant Administrator role" : "Cấp quyền Quản trị viên",
      description: isEn
        ? `Grant admin privileges to ${userLabel}. They will gain access to /admin.`
        : `Cấp quyền admin cho ${userLabel}. Tài khoản này sẽ có thể truy cập toàn bộ trang /admin.`,
      confirmLabel: isEn ? "Grant admin" : "Cấp quyền admin",
      variant: "primary",
      showReason: false,
    },
    demote: {
      title: isEn ? "Remove Administrator role" : "Gỡ quyền Quản trị viên",
      description: isEn
        ? `Remove admin role from ${userLabel}. All active sessions for this user will be revoked immediately.`
        : `Gỡ quyền admin khỏi ${userLabel}. Toàn bộ phiên đăng nhập của tài khoản này sẽ bị thu hồi ngay lập tức.`,
      confirmLabel: isEn ? "Remove admin" : "Xác nhận gỡ quyền",
      variant: "danger",
      showReason: false,
    },
    revoke: {
      title: isEn ? "Force logout all devices" : "Đăng xuất cưỡng bức toàn bộ thiết bị",
      description: isEn
        ? `Revoke all active sessions for ${userLabel}. They will be signed out immediately.`
        : `Thu hồi toàn bộ phiên đăng nhập đang hoạt động của ${userLabel}. Tài khoản sẽ bị đăng xuất ngay lập tức.`,
      confirmLabel: isEn ? "Revoke sessions" : "Thu hồi phiên",
      variant: "danger",
      showReason: false,
    },
  }[type];

  function handleSubmit(e) {
    e.preventDefault();
    onConfirm({ reason: reason.trim() || undefined });
  }

  return (
    <Modal
      title={config.title}
      titleId="admin-user-action-confirm-title"
      size="sm"
      disableClose={isPending}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm leading-relaxed text-ink-secondary">
          {config.description}
        </p>

        {config.showReason && (
          <Input
            label={isEn ? "Reason (optional)" : "Lý do (tùy chọn)"}
            placeholder={
              isEn
                ? "Enter reason for audit log..."
                : "Nhập lý do để lưu vào nhật ký kiểm toán..."
            }
            maxLength={255}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={isPending}
            containerClassName="mb-0"
          />
        )}

        <FormError message={errorMessage} />

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onClose}
            disabled={isPending}
          >
            {isEn ? "Cancel" : "Hủy"}
          </Button>
          <Button
            type="submit"
            variant={config.variant}
            size="sm"
            loading={isPending}
          >
            {config.confirmLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

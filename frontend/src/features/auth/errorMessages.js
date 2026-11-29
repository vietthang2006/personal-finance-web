import { formatCooldownDuration } from "@/shared/hooks/useRateLimitCountdown";
import { translatePasswordServerError } from "@/shared/lib/validators";

const NETWORK = "Không kết nối được máy chủ. Vui lòng thử lại";

function formatRateLimitFallback(err) {
  if (Number.isFinite(err?.retryAfter) && err.retryAfter > 0) {
    return `Bạn thao tác quá nhiều lần. Vui lòng thử lại sau ${formatCooldownDuration(err.retryAfter)}`;
  }
  return "Bạn thao tác quá nhiều lần. Vui lòng đợi ít phút rồi thử lại";
}

export function loginErrorMessage(err) {
  if (err.code === "NETWORK_ERROR") return NETWORK;
  if (err.status === 429) return formatRateLimitFallback(err);
  if (err.status === 401) {
    if (/locked/i.test(err.message ?? "")) {
      return "Tài khoản đang tạm khóa để bảo vệ an toàn. Vui lòng thử lại sau";
    }
    return "Email hoặc mật khẩu không đúng (hoặc tài khoản đang tạm khóa do nhập sai nhiều lần)";
  }
  if (err.status === 422) {
    const pwdMsg =
      translatePasswordServerError(err.details?.password) ||
      translatePasswordServerError(err.message);
    return pwdMsg || "Email hoặc mật khẩu không hợp lệ";
  }
  return err.message || "Có lỗi xảy ra";
}

export function registerErrorMessage(err) {
  if (err.code === "NETWORK_ERROR") return NETWORK;
  if (err.status === 429) return formatRateLimitFallback(err);
  if (err.status === 409) return "Email hoặc tên đăng nhập đã được sử dụng";
  if (err.status === 422) {
    const pwdMsg =
      translatePasswordServerError(err.details?.password) ||
      translatePasswordServerError(err.details?.body) ||
      translatePasswordServerError(err.message);
    if (pwdMsg) return pwdMsg;
  }
  return err.message || "Không thể tạo tài khoản";
}

export function forgotPasswordErrorMessage(err) {
  if (err.code === "NETWORK_ERROR") return NETWORK;
  if (err.status === 429) return formatRateLimitFallback(err);
  if (err.status === 422) return "Địa chỉ email không hợp lệ";
  return err.message || "Có lỗi xảy ra";
}

export function resetPasswordErrorMessage(err) {
  if (err.code === "NETWORK_ERROR") return NETWORK;
  if (err.status === 429) return formatRateLimitFallback(err);
  const pwdMsg =
    translatePasswordServerError(err.details?.new_password) ||
    translatePasswordServerError(err.details?.body) ||
    translatePasswordServerError(err.message);
  if (pwdMsg) return pwdMsg;
  return err.message || "Không thể đặt lại mật khẩu";
}

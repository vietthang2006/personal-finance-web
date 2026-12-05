import { formatCooldownDuration } from "@/shared/hooks/useRateLimitCountdown";
import { getCurrentLang } from "@/shared/i18n/i18nContext";
import { translatePasswordServerError } from "@/shared/lib/validators";

function isEn() {
  return getCurrentLang() === "en";
}

function networkMsg() {
  return isEn()
    ? "Cannot connect to server. Please try again."
    : "Không kết nối được máy chủ. Vui lòng thử lại";
}

function formatRateLimitFallback(err) {
  if (Number.isFinite(err?.retryAfter) && err.retryAfter > 0) {
    const dur = formatCooldownDuration(err.retryAfter);
    return isEn()
      ? `Too many attempts. Please try again in ${dur}`
      : `Bạn thao tác quá nhiều lần. Vui lòng thử lại sau ${dur}`;
  }
  return isEn()
    ? "Too many attempts. Please wait a few minutes and try again"
    : "Bạn thao tác quá nhiều lần. Vui lòng đợi ít phút rồi thử lại";
}

export function loginErrorMessage(err) {
  if (err.code === "NETWORK_ERROR") return networkMsg();
  if (err.status === 429) return formatRateLimitFallback(err);
  if (err.status === 401) {
    if (/locked/i.test(err.message ?? "")) {
      return isEn()
        ? "Account is temporarily locked for security. Please try again later."
        : "Tài khoản đang tạm khóa để bảo vệ an toàn. Vui lòng thử lại sau";
    }
    return isEn()
      ? "Invalid email, username, or password"
      : "Email, tên đăng nhập hoặc mật khẩu không đúng";
  }
  if (err.status === 422) {
    const pwdMsg =
      translatePasswordServerError(err.details?.password) ||
      translatePasswordServerError(err.message);
    return pwdMsg || (isEn() ? "Invalid credentials" : "Email hoặc mật khẩu không hợp lệ");
  }
  return err.message || (isEn() ? "An error occurred" : "Có lỗi xảy ra");
}

export function registerErrorMessage(err) {
  if (err.code === "NETWORK_ERROR") return networkMsg();
  if (err.status === 429) return formatRateLimitFallback(err);
  if (err.status === 409) {
    return isEn()
      ? "Email or username is already in use"
      : "Email hoặc tên đăng nhập đã được sử dụng";
  }
  if (err.status === 422) {
    const pwdMsg =
      translatePasswordServerError(err.details?.password) ||
      translatePasswordServerError(err.details?.body) ||
      translatePasswordServerError(err.message);
    if (pwdMsg) return pwdMsg;
  }
  return err.message || (isEn() ? "Could not create account" : "Không thể tạo tài khoản");
}

export function forgotPasswordErrorMessage(err) {
  if (err.code === "NETWORK_ERROR") return networkMsg();
  if (err.status === 429) return formatRateLimitFallback(err);
  if (err.status === 422) {
    return isEn() ? "Invalid email address" : "Địa chỉ email không hợp lệ";
  }
  return err.message || (isEn() ? "An error occurred" : "Có lỗi xảy ra");
}

export function resetPasswordErrorMessage(err) {
  if (err.code === "NETWORK_ERROR") return networkMsg();
  if (err.status === 429) return formatRateLimitFallback(err);
  const pwdMsg =
    translatePasswordServerError(err.details?.new_password) ||
    translatePasswordServerError(err.details?.body) ||
    translatePasswordServerError(err.message);
  if (pwdMsg) return pwdMsg;
  return err.message || (isEn() ? "Could not reset password" : "Không thể đặt lại mật khẩu");
}

export function googleLoginErrorMessage(err) {
  if (err?.code === "NETWORK_ERROR") return networkMsg();
  if (err?.status === 429) return formatRateLimitFallback(err);
  if (err?.status === 401) {
    return isEn()
      ? "Could not verify your Google account or the account is locked."
      : "Không thể xác thực tài khoản Google hoặc tài khoản đã bị khóa.";
  }
  if (err?.status === 503) {
    return isEn()
      ? "Google sign-in is currently unavailable."
      : "Đăng nhập bằng Google hiện tạm ngưng.";
  }
  if (err?.status === 409) {
    return isEn()
      ? "Could not complete Google sign-in. Please try again."
      : "Không thể hoàn tất đăng nhập bằng Google. Vui lòng thử lại.";
  }
  return err?.message || (isEn() ? "Google sign-in failed" : "Đăng nhập bằng Google thất bại");
}

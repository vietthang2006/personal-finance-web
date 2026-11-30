import { getCurrentLang } from "@/shared/i18n/i18nContext";

export const EMAIL_RE = /^\S+@\S+\.\S+$/;
export const USERNAME_RE = /^(?=.*[A-Za-z0-9])[A-Za-z0-9_.-]{3,50}$/;

const COMMON_WEAK_PASSWORDS = new Set([
  "password",
  "password1",
  "password1!",
  "password123",
  "password123!",
  "p@ssw0rd",
  "p@ssword1",
  "p@ssw0rd123",
  "qwerty123",
  "qwerty123!",
  "qwertyuiop1!",
  "admin123",
  "admin123!",
  "admin@123",
  "welcome1",
  "welcome1!",
  "welcome123!",
  "12345678",
  "12345678a!",
  "12345678aa!",
  "letmein1!",
  "iloveyou1!",
  "abcd1234!",
]);

const REPEATED_CHAR_RE = /(.)\1{3,}/;

function hasControlChar(str) {
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code < 32 || code === 127) return true;
  }
  return false;
}

function hasSpecialChar(str) {
  for (let i = 0; i < str.length; i += 1) {
    const ch = str[i];
    const isAlnum =
      (ch >= "A" && ch <= "Z") ||
      (ch >= "a" && ch <= "z") ||
      (ch >= "0" && ch <= "9");
    if (!isAlnum && !/\s/.test(ch)) return true;
  }
  return false;
}

/**
 * Kiểm tra độ mạnh mật khẩu khớp hoàn toàn với app/core/security.py & app/schemas/user.py.
 * Trả về chuỗi lỗi tiếng Việt, hoặc "" nếu hợp lệ.
 */
export function passwordError(value, { email, username, oldPassword } = {}) {
  const isEn = getCurrentLang() === "en";
  const pwd = String(value ?? "");
  if (pwd.length < 8) {
    return isEn ? "Password must be at least 8 characters" : "Mật khẩu tối thiểu 8 ký tự";
  }
  if (new TextEncoder().encode(pwd).length > 72) {
    return isEn
      ? "Password must not exceed 72 UTF-8 bytes"
      : "Mật khẩu không được vượt quá 72 byte (UTF-8)";
  }
  if (hasControlChar(pwd)) {
    return isEn
      ? "Password must not contain control characters"
      : "Mật khẩu không được chứa ký tự điều khiển";
  }
  if (!/[A-Z]/.test(pwd)) {
    return isEn
      ? "Password must include at least one uppercase letter (A–Z)"
      : "Mật khẩu phải có ít nhất 1 chữ cái viết hoa (A–Z)";
  }
  if (!/[a-z]/.test(pwd)) {
    return isEn
      ? "Password must include at least one lowercase letter (a–z)"
      : "Mật khẩu phải có ít nhất 1 chữ cái viết thường (a–z)";
  }
  if (!/[0-9]/.test(pwd)) {
    return isEn
      ? "Password must include at least one digit (0–9)"
      : "Mật khẩu phải có ít nhất 1 chữ số (0–9)";
  }
  if (!hasSpecialChar(pwd)) {
    return isEn
      ? "Password must include at least one special character (e.g. @, #, !, $…)"
      : "Mật khẩu phải có ít nhất 1 ký tự đặc biệt (ví dụ: @, #, !, $…)";
  }
  if (REPEATED_CHAR_RE.test(pwd)) {
    return isEn
      ? "Password must not repeat the same character 4 times in a row"
      : "Mật khẩu không được lặp liên tiếp 4 ký tự giống nhau";
  }

  const lowered = pwd.trim().toLowerCase();
  if (COMMON_WEAK_PASSWORDS.has(lowered)) {
    return isEn
      ? "Password is too common and easy to guess"
      : "Mật khẩu quá phổ biến và dễ đoán, vui lòng chọn mật khẩu khác";
  }

  if (username) {
    const cleanUser = String(username).trim().toLowerCase();
    if (cleanUser.length >= 3 && lowered.includes(cleanUser)) {
      return isEn
        ? "Password must not contain your username"
        : "Mật khẩu không được chứa tên đăng nhập";
    }
  }

  if (email) {
    const localPart = String(email).trim().toLowerCase().split("@")[0] ?? "";
    if (localPart.length >= 3 && lowered.includes(localPart)) {
      return isEn
        ? "Password must not contain your email address"
        : "Mật khẩu không được chứa tên tài khoản email";
    }
  }

  if (oldPassword !== undefined && oldPassword !== "" && pwd === oldPassword) {
    return isEn
      ? "New password must differ from current password"
      : "Mật khẩu mới không được trùng với mật khẩu hiện tại";
  }

  return "";
}

const PASSWORD_SERVER_PATTERNS = [
  [/at least 8 characters/i, "Mật khẩu tối thiểu 8 ký tự", "Password must be at least 8 characters"],
  [/at most 72 utf-8 bytes|at most 72 characters/i, "Mật khẩu không được vượt quá 72 byte (UTF-8)", "Password must not exceed 72 UTF-8 bytes"],
  [/control characters/i, "Mật khẩu không được chứa ký tự điều khiển", "Password must not contain control characters"],
  [/uppercase letter/i, "Mật khẩu phải có ít nhất 1 chữ cái viết hoa (A–Z)", "Password must include at least one uppercase letter (A–Z)"],
  [/lowercase letter/i, "Mật khẩu phải có ít nhất 1 chữ cái viết thường (a–z)", "Password must include at least one lowercase letter (a–z)"],
  [/at least one digit/i, "Mật khẩu phải có ít nhất 1 chữ số (0–9)", "Password must include at least one digit (0–9)"],
  [/special character/i, "Mật khẩu phải có ít nhất 1 ký tự đặc biệt (ví dụ: @, #, !, $…)", "Password must include at least one special character"],
  [/identical consecutive characters/i, "Mật khẩu không được lặp liên tiếp 4 ký tự giống nhau", "Password must not repeat 4 identical consecutive characters"],
  [/too common|easily guessable/i, "Mật khẩu quá phổ biến và dễ đoán, vui lòng chọn mật khẩu khác", "Password is too common and easily guessable"],
  [/must not contain username/i, "Mật khẩu không được chứa tên đăng nhập", "Password must not contain username"],
  [/must not contain email/i, "Mật khẩu không được chứa tên tài khoản email", "Password must not contain email"],
  [/different from current password/i, "Mật khẩu mới không được trùng với mật khẩu hiện tại", "New password must be different from current password"],
];

export function translatePasswordServerError(rawMessage) {
  if (!rawMessage || typeof rawMessage !== "string") return null;
  const isEn = getCurrentLang() === "en";
  for (const [pattern, vi, en] of PASSWORD_SERVER_PATTERNS) {
    if (pattern.test(rawMessage)) return isEn ? en : vi;
  }
  return null;
}

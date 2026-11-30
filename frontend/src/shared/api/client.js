import { getCurrentLang } from "@/shared/i18n/i18nContext";
import { tokenStorage } from "@/shared/lib/tokenStorage";

const BASE = import.meta.env.VITE_API_URL ?? "/api/v1";

// Khớp TokenPair của backend (app/schemas/user.py)
export const ACCESS_FIELD = "access_token";
export const REFRESH_FIELD = "refresh_token";
const REFRESH_PATH = "/auth/refresh";

export class ApiError extends Error {
  constructor(status, code, message, details, retryAfter = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;         // mã HTTP (0 nếu không kết nối được)
    this.code = code;             // "NETWORK_ERROR", "VALIDATION_ERROR", "RATE_LIMITED" hoặc mã backend
    this.details = details;       // với 422: { tenTruong: "thông báo" }
    this.retryAfter = retryAfter; // số giây chờ từ header Retry-After (với 429)
  }
}

export function parseRetryAfter(headers) {
  const raw = headers?.get?.("Retry-After") ?? headers?.get?.("retry-after");
  if (!raw) return null;
  const trimmed = String(raw).trim();
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.ceil(seconds);
  }
  const dateMs = Date.parse(trimmed);
  if (!Number.isNaN(dateMs)) {
    const diffSec = Math.ceil((dateMs - Date.now()) / 1000);
    return diffSec > 0 ? diffSec : 1;
  }
  return null;
}

// Hàm cấp thấp: gửi request, KHÔNG xử lý refresh
async function rawFetch(path, { skipAuth, ...options } = {}, accessToken) {
  const headers = { ...options.headers };
  if (options.body !== undefined && !(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }
  if (accessToken && !skipAuth) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  try {
    return await fetch(`${BASE}${path}`, { ...options, headers });
  } catch {
    const isEn = getCurrentLang() === "en";
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      isEn ? "Cannot connect to the server" : "Không kết nối được máy chủ"
    );
  }
}

// Nhiều request cùng gặp 401 thì chỉ refresh MỘT lần
let refreshing = null;

async function refreshTokens() {
  const tokens = tokenStorage.get();
  const used = tokens?.[REFRESH_FIELD];
  if (!used) return { tokens: null, unauthorized: true };

  if (!refreshing) {
    refreshing = (async () => {
      try {
        const res = await rawFetch(REFRESH_PATH, {
          method: "POST",
          skipAuth: true,
          body: JSON.stringify({ [REFRESH_FIELD]: used }),
        });
        if (res.ok) {
          const merged = { ...tokens, ...(await res.json()) };
          tokenStorage.set(merged);
          return { tokens: merged, unauthorized: false };
        }
        if (res.status === 429) {
          const data = await res.json().catch(() => null);
          throw parseError(res.status, data, res.headers);
        }
        if (res.status !== 401 && res.status !== 403) {
          return { tokens: null, unauthorized: false };
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 429) {
          throw err;
        }
        return { tokens: null, unauthorized: false };
      }
      // Backend đổi refresh token sau mỗi lần dùng. Nếu một tab khác vừa
      // làm mới trước, refresh token đã đổi -> dùng bản mới thay vì đăng xuất
      const current = tokenStorage.get();
      if (current && current[REFRESH_FIELD] !== used) {
        return { tokens: current, unauthorized: false };
      }
      return { tokens: null, unauthorized: true };
    })().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

// AuthProvider đăng ký hàm này để xử lý khi phiên hết hạn hẳn
let onUnauthorized = () => {};
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

// Chấp nhận đủ 3 dạng lỗi từ backend:
//  1. AppError / IntegrityError (app/core/errors.py): { error_code, message, details }
//  2. Chuẩn lồng:                                     { error: { code, message, details } }
//  3. FastAPI / Pydantic mặc định:                    { detail: "..." } hoặc { detail: [{ loc, msg }] }
function parseError(status, data, headers) {
  const isEn = getCurrentLang() === "en";
  const genericError = isEn ? "Something went wrong" : "Có lỗi xảy ra";
  const retryAfter = status === 429 ? parseRetryAfter(headers) : null;
  const fallbackCode = status === 429 ? "RATE_LIMITED" : null;

  if (data?.error) {
    return new ApiError(
      status,
      data.error.code ?? fallbackCode,
      data.error.message ?? genericError,
      data.error.details ?? null,
      retryAfter
    );
  }

  if (data?.error_code || (typeof data?.message === "string" && !data?.detail)) {
    return new ApiError(
      status,
      data.error_code ?? fallbackCode,
      data.message ?? genericError,
      data.details && Object.keys(data.details).length > 0 ? data.details : null,
      retryAfter
    );
  }

  const detail = data?.detail;

  if (typeof detail === "string") {
    return new ApiError(status, fallbackCode, detail, null, retryAfter);
  }

  if (Array.isArray(detail)) {
    const fields = {};
    for (const d of detail) {
      const name = d.loc?.[d.loc.length - 1];
      if (typeof name === "string" && !(name in fields)) fields[name] = d.msg;
    }
    return new ApiError(
      status,
      "VALIDATION_ERROR",
      isEn ? "Invalid data" : "Dữ liệu không hợp lệ",
      fields,
      retryAfter
    );
  }

  return new ApiError(status, fallbackCode, genericError, null, retryAfter);
}

async function fetchWithAuthRetry(path, options = {}) {
  const tokens = tokenStorage.get();
  let res = await rawFetch(path, options, tokens?.[ACCESS_FIELD]);

  // Backend không có mã TOKEN_EXPIRED: mọi 401 của request có token
  // đều thử làm mới đúng 1 lần
  if (res.status === 401 && !options.skipAuth && tokens?.[REFRESH_FIELD]) {
    const refreshResult = await refreshTokens();
    if (refreshResult.tokens) {
      res = await rawFetch(path, options, refreshResult.tokens[ACCESS_FIELD]);
      if (res.status === 401) onUnauthorized();
    } else if (refreshResult.unauthorized) {
      onUnauthorized();
    }
  }

  return res;
}

export async function request(path, options = {}) {
  const res = await fetchWithAuthRetry(path, options);

  if (res.status === 204) return null;

  const data = await res.json().catch(() => null);
  if (!res.ok) throw parseError(res.status, data, res.headers);
  return data;
}

export async function downloadBlob(path, fileName = "download") {
  const res = await fetchWithAuthRetry(path, { method: "GET" });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw parseError(res.status, data, res.headers);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// Biến { page: 1, q: "" } thành "?page=1" (bỏ giá trị rỗng)
function withQuery(path, params) {
  if (!params) return path;
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") qs.append(k, v);
  });
  const s = qs.toString();
  return s ? `${path}?${s}` : path;
}

const json = (body) => (body === undefined ? undefined : JSON.stringify(body));

export const api = {
  get: (path, { params, ...opts } = {}) =>
    request(withQuery(path, params), opts),
  post: (path, body, opts = {}) =>
    request(path, { ...opts, method: "POST", body: json(body) }),
  patch: (path, body, opts = {}) =>
    request(path, { ...opts, method: "PATCH", body: json(body) }),
  put: (path, body, opts = {}) =>
    request(path, { ...opts, method: "PUT", body: json(body) }),
  del: (path, opts = {}) => request(path, { ...opts, method: "DELETE" }),
};

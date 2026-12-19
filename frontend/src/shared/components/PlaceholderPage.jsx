import { Link } from "react-router-dom";
import { ArrowLeft, Compass } from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";

export default function PlaceholderPage({ title }) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const isNotFound = title === "Không tìm thấy trang" || title === "Page not found";

  if (isNotFound) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-fluted-brunswick px-4 py-12">
        <div className="w-full max-w-md rounded-none border border-border-strong/60 border-t-2 border-t-brand-500 bg-shell px-8 py-12 text-center shadow-shell">
          <p
            className="font-display bg-gradient-to-br from-[#52F6C3] via-[#15C992] to-[#0E8A63] bg-clip-text text-7xl font-bold tracking-tight text-transparent sm:text-8xl"
            aria-hidden="true"
          >
            404
          </p>
          <h1 className="mt-4 text-2xl font-semibold tracking-[-0.01em] text-ink-primary">
            {isEn ? "Page not found" : "Không tìm thấy trang"}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
            {isEn
              ? "The URL does not exist or has been moved to another address."
              : "Đường dẫn không tồn tại hoặc đã được chuyển sang địa chỉ khác."}
          </p>
          <Link
            to="/dashboard"
            className="mt-7 inline-flex h-10 items-center justify-center gap-2 rounded-[10px] border border-[#2FE3AC]/35 bg-brand-gradient px-6 text-sm font-semibold text-white shadow-glow transition-[background-color,box-shadow,transform] duration-200 hover:bg-brand-gradient-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
          >
            <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
            <span>{isEn ? "Back to Dashboard" : "Về tổng quan"}</span>
          </Link>
        </div>
      </main>
    );
  }

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-[28px] font-semibold tracking-[-0.015em] text-ink-primary">
          {title}
        </h1>
      </header>

      <div className="flex flex-col items-center justify-center rounded-none border border-border bg-surface px-6 py-16 text-center shadow-card">
        <div
          className="mb-4 flex size-14 items-center justify-center rounded-none border border-brand-border bg-brand-100 text-brand-700"
          aria-hidden="true"
        >
          <Compass className="size-6" strokeWidth={1.75} />
        </div>

        <p className="text-base font-semibold text-ink-primary">
          {isEn ? "Feature in progress" : "Đang hoàn thiện tính năng"}
        </p>
        <p className="mt-1.5 max-w-md text-sm leading-relaxed text-ink-secondary">
          {isEn
            ? "This module is under development and will connect live data in the next release."
            : "Phân hệ này đang được phát triển và sẽ sớm kết nối dữ liệu trong phiên bản tiếp theo."}
        </p>

        <Link
          to="/dashboard"
          className="mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-[10px] border border-border bg-brand-50 px-5 text-sm font-semibold text-brand-700 transition-colors duration-200 hover:border-border-strong hover:bg-brand-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>{isEn ? "Back to Dashboard" : "Về tổng quan"}</span>
        </Link>
      </div>
    </section>
  );
}

import { Link } from "react-router-dom";
import { ArrowLeft, Compass } from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";

export default function PlaceholderPage({ title }) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const isNotFound = title === "Không tìm thấy trang" || title === "Page not found";

  if (isNotFound) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12">
        <div className="w-full max-w-md rounded-[20px] border border-border bg-surface-1 px-8 py-12 text-center shadow-card">
          <p
            className="font-display text-7xl font-bold tracking-tight text-brand sm:text-8xl"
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
            className="mt-7 inline-flex h-10 items-center justify-center gap-2 rounded-[10px] bg-brand px-6 text-sm font-semibold text-[var(--color-brand-ink)] transition-colors duration-150 hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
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
        <h1 className="text-[26px] font-bold tracking-[-0.02em] text-ink-primary">
          {title}
        </h1>
      </header>

      <div className="flex flex-col items-center justify-center rounded-[16px] border border-border bg-surface-1 px-6 py-16 text-center shadow-card">
        <div
          className="mb-4 flex size-14 items-center justify-center rounded-[14px] border border-brand-border bg-brand-soft text-brand"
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
          className="mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-[10px] border border-border bg-brand-soft px-5 text-sm font-semibold text-brand-700 transition-colors duration-150 hover:border-brand-border hover:bg-brand-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          <span>{isEn ? "Back to Dashboard" : "Về tổng quan"}</span>
        </Link>
      </div>
    </section>
  );
}

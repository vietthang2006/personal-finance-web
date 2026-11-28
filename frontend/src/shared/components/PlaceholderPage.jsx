import { Link } from "react-router-dom";

export default function PlaceholderPage({ title }) {
  const isNotFound = title === "Không tìm thấy trang";

  return (
    <section className="space-y-6">
      <header className="border-b border-border pb-4">
        <h1 className="text-[26px] font-semibold tracking-tight text-ink-primary">
          {title}
        </h1>
      </header>

      <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-surface px-6 py-16 text-center">
        <div
          className="mb-3 flex size-10 items-center justify-center rounded-lg border border-border bg-surface-subtle text-ink-secondary"
          aria-hidden="true"
        >
          <svg
            className="size-5"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {isNotFound ? (
              <>
                <circle cx="10" cy="10" r="7.5" />
                <path d="M7.5 7.5l5 5M12.5 7.5l-5 5" />
              </>
            ) : (
              <>
                <rect x="3" y="4" width="14" height="12" rx="2" />
                <path d="M3 8h14M7 12h6" />
              </>
            )}
          </svg>
        </div>

        <p className="text-sm font-medium text-ink-primary">
          {isNotFound ? "Đường dẫn không tồn tại hoặc đã thay đổi" : "Đang xây dựng..."}
        </p>
        <p className="mt-1 max-w-md text-xs text-ink-secondary">
          {isNotFound
            ? "Kiểm tra lại địa chỉ trang hoặc quay về khu vực quản lý tài chính của bạn."
            : "Phân hệ này đang được hoàn thiện và sẽ sớm kết nối dữ liệu trong phiên bản tiếp theo."}
        </p>

        {isNotFound && (
          <Link
            to="/dashboard"
            className="mt-4 inline-flex h-8 items-center justify-center rounded-lg border border-border-strong bg-surface px-3 text-xs font-medium text-ink-primary transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Về trang chính
          </Link>
        )}
      </div>
    </section>
  );
}

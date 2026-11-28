import { Outlet } from "react-router-dom";

export default function AuthLayout() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-10">
      <div className="mb-6 flex flex-col items-center gap-2.5 text-center">
        <div
          className="flex size-9 items-center justify-center rounded-lg bg-brand text-white"
          aria-hidden="true"
        >
          <svg
            className="size-4.5"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M2.5 11.5L6 8l2.5 2.5L13.5 5" />
            <path d="M10.5 5h3v3" />
          </svg>
        </div>
        <h1 className="text-base font-semibold tracking-tight text-ink-primary">
          Quản lý chi tiêu cá nhân
        </h1>
      </div>

      <div className="w-full max-w-[400px] rounded-xl border border-border bg-surface p-6 sm:p-7">
        <Outlet />
      </div>
    </div>
  );
}

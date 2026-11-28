import ProfileForm from "../components/ProfileForm";
import ChangePasswordForm from "../components/ChangePasswordForm";

export default function ProfilePage() {
  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <header>
        <h1 className="text-[26px] font-semibold tracking-tight text-ink-primary">
          Hồ sơ cá nhân
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Quản lý thông tin tài khoản, tiền tệ mặc định và mật khẩu đăng nhập.
        </p>
      </header>

      <div className="rounded-xl border border-border bg-surface p-6">
        <ProfileForm />
      </div>

      <div className="rounded-xl border border-border bg-surface p-6">
        <ChangePasswordForm />
      </div>
    </section>
  );
}

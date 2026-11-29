from email.message import EmailMessage
from email.utils import formataddr
import html
import logging
import smtplib
import ssl
from urllib.parse import urlencode

from app.core.config import settings


logger = logging.getLogger(__name__)


class EmailService:
    """
    SMTP email dispatcher using Python standard library (smtplib + ssl + EmailMessage).
    Designed to run safely inside FastAPI BackgroundTasks without leaking sensitive tokens to logs.
    """

    def build_password_reset_url(self, raw_token: str) -> str:
        base = settings.frontend_base_url.rstrip("/")
        query = urlencode({"token": raw_token})
        return f"{base}/reset-password?{query}"

    def send_password_reset_email(
        self,
        to_email: str,
        raw_token: str,
        expire_minutes: int | None = None,
    ) -> bool:
        ttl = expire_minutes or settings.password_reset_token_expire_minutes
        reset_url = self.build_password_reset_url(raw_token)
        escaped_url = html.escape(reset_url, quote=True)

        subject = f"[{settings.app_name}] Đặt lại mật khẩu tài khoản của bạn"
        text_body = (
            "Xin chào,\n\n"
            "Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn.\n"
            f"Vui lòng truy cập liên kết sau để thiết lập mật khẩu mới (hiệu lực {ttl} phút):\n\n"
            f"{reset_url}\n\n"
            "Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email này. "
            "Mật khẩu hiện tại của bạn vẫn an toàn.\n"
        )
        html_body = (
            "<html><body style='font-family: Arial, sans-serif; color: #1f2937; line-height: 1.6;'>"
            "<h3>Đặt lại mật khẩu tài khoản</h3>"
            "<p>Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn.</p>"
            f"<p>Liên kết đặt lại mật khẩu có hiệu lực trong <strong>{ttl} phút</strong>:</p>"
            f"<p><a href='{escaped_url}' style='display:inline-block;padding:10px 18px;"
            "background:#2563eb;color:#ffffff;text-decoration:none;border-radius:6px;'>"
            "Đặt lại mật khẩu</a></p>"
            "<p style='font-size:12px;color:#6b7280;'>Nếu bạn không thực hiện yêu cầu này, "
            "vui lòng bỏ qua email này.</p>"
            "</body></html>"
        )
        return self._send_email(to_email=to_email, subject=subject, text_body=text_body, html_body=html_body)

    def send_password_changed_alert(self, to_email: str, ip_address: str | None = None) -> bool:
        ip_info = ip_address or "không xác định"
        subject = f"[{settings.app_name}] Cảnh báo bảo mật: Mật khẩu đã được thay đổi"
        text_body = (
            "Xin chào,\n\n"
            f"Mật khẩu tài khoản của bạn vừa được thay đổi (IP: {ip_info}).\n"
            "Nếu không phải bạn thực hiện, vui lòng sử dụng chức năng Quên mật khẩu ngay lập tức.\n"
        )
        html_body = (
            "<html><body style='font-family: Arial, sans-serif; color: #1f2937; line-height: 1.6;'>"
            "<h3>Mật khẩu tài khoản đã được thay đổi</h3>"
            f"<p>Mật khẩu tài khoản của bạn vừa được cập nhật từ địa chỉ IP: <strong>{html.escape(ip_info)}</strong>.</p>"
            "<p>Nếu không phải bạn thực hiện, vui lòng khôi phục mật khẩu ngay lập tức.</p>"
            "</body></html>"
        )
        return self._send_email(to_email=to_email, subject=subject, text_body=text_body, html_body=html_body)

    def send_account_locked_alert(
        self,
        to_email: str,
        lockout_minutes: int,
        ip_address: str | None = None,
    ) -> bool:
        ip_info = ip_address or "không xác định"
        subject = f"[{settings.app_name}] Cảnh báo bảo mật: Tạm khóa đăng nhập do nhập sai nhiều lần"
        text_body = (
            "Xin chào,\n\n"
            f"Hệ thống phát hiện nhiều lần đăng nhập sai liên tiếp vào tài khoản của bạn (IP: {ip_info}).\n"
            f"Để bảo vệ an toàn, tính năng đăng nhập tạm khóa trong {lockout_minutes} phút.\n"
        )
        html_body = (
            "<html><body style='font-family: Arial, sans-serif; color: #1f2937; line-height: 1.6;'>"
            "<h3>Cảnh báo đăng nhập bất thường</h3>"
            f"<p>Hệ thống phát hiện nhiều lần thử mật khẩu sai từ IP <strong>{html.escape(ip_info)}</strong>.</p>"
            f"<p>Tài khoản được tạm khóa đăng nhập trong <strong>{lockout_minutes} phút</strong> để bảo vệ an toàn.</p>"
            "</body></html>"
        )
        return self._send_email(to_email=to_email, subject=subject, text_body=text_body, html_body=html_body)

    def _send_email(
        self,
        *,
        to_email: str,
        subject: str,
        text_body: str,
        html_body: str,
    ) -> bool:
        if not settings.smtp_enabled:
            logger.info("SMTP is disabled; skipping email dispatch to %s", to_email)
            return False

        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = formataddr((settings.smtp_from_name, settings.smtp_from_email))
        msg["To"] = to_email
        msg.set_content(text_body, charset="utf-8")
        msg.add_alternative(html_body, subtype="html", charset="utf-8")

        context = ssl.create_default_context()
        username = settings.smtp_username
        password = settings.smtp_password.get_secret_value() if settings.smtp_password else None

        try:
            if settings.smtp_port == 465:
                with smtplib.SMTP_SSL(
                    settings.smtp_host,
                    settings.smtp_port,
                    timeout=settings.smtp_timeout_seconds,
                    context=context,
                ) as smtp:
                    if username and password:
                        smtp.login(username, password)
                    smtp.send_message(msg)
            else:
                with smtplib.SMTP(
                    settings.smtp_host,
                    settings.smtp_port,
                    timeout=settings.smtp_timeout_seconds,
                ) as smtp:
                    smtp.ehlo()
                    if settings.smtp_use_tls:
                        smtp.starttls(context=context)
                        smtp.ehlo()
                    if username and password:
                        smtp.login(username, password)
                    smtp.send_message(msg)
            return True
        except (smtplib.SMTPException, OSError):
            logger.exception("Failed to send SMTP email to %s via %s:%s", to_email, settings.smtp_host, settings.smtp_port)
            return False

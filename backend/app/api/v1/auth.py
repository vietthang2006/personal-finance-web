import hashlib

from fastapi import APIRouter, BackgroundTasks, HTTPException, Request, Response, status
from sqlalchemy.exc import IntegrityError

from app.api.deps import AuthServiceDep, DbSession
from app.core.config import settings
from app.core.rate_limit import enforce_rate_limit, extract_client_ip
from app.schemas.user import (
    AuthProvidersResponse,
    ForgotPasswordRequest,
    GoogleLoginRequest,
    GoogleProviderInfo,
    LoginRequest,
    MessageResponse,
    RefreshRequest,
    ResetPasswordRequest,
    TokenPair,
    UserCreate,
)
from app.services.auth_service import AuthenticationError, PasswordResetError, RegistrationError
from app.services.google_oauth_service import GoogleOAuthNotConfiguredError


router = APIRouter(prefix="/auth", tags=["authentication"])


def _ip_bucket(request: Request) -> str:
    return extract_client_ip(request) or "unknown"


def _email_hash(email: str) -> str:
    return hashlib.sha256(email.strip().lower().encode("utf-8")).hexdigest()[:32]


@router.post("/register", response_model=TokenPair, status_code=status.HTTP_201_CREATED)
def register(
    data: UserCreate,
    request: Request,
    auth_service: AuthServiceDep,
    db: DbSession,
) -> TokenPair:
    ip = _ip_bucket(request)
    enforce_rate_limit(
        f"register:ip:{ip}",
        max_requests=settings.rate_limit_register_ip_requests,
        window_seconds=settings.rate_limit_register_ip_window_seconds,
    )
    try:
        _, pair = auth_service.register(data, request)
        return pair
    except RegistrationError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email or username is already registered",
        ) from exc


@router.post("/login", response_model=TokenPair)
def login(
    data: LoginRequest,
    request: Request,
    background_tasks: BackgroundTasks,
    auth_service: AuthServiceDep,
    db: DbSession,
) -> TokenPair:
    ip = _ip_bucket(request)
    enforce_rate_limit(
        f"login:ip:{ip}",
        max_requests=settings.rate_limit_login_ip_requests,
        window_seconds=settings.rate_limit_login_ip_window_seconds,
    )
    enforce_rate_limit(
        f"login:acct:{ip}:{_email_hash(str(data.email))}",
        max_requests=settings.rate_limit_login_account_requests,
        window_seconds=settings.rate_limit_login_account_window_seconds,
    )
    try:
        _, pair = auth_service.login(data, request, background_tasks=background_tasks)
        return pair
    except AuthenticationError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Could not create session") from exc


@router.post("/refresh", response_model=TokenPair)
def refresh(
    data: RefreshRequest,
    request: Request,
    auth_service: AuthServiceDep,
    db: DbSession,
) -> TokenPair:
    ip = _ip_bucket(request)
    enforce_rate_limit(
        f"refresh:ip:{ip}",
        max_requests=settings.rate_limit_refresh_ip_requests,
        window_seconds=settings.rate_limit_refresh_ip_window_seconds,
    )
    try:
        return auth_service.rotate_refresh_token(data.refresh_token, request=request)
    except AuthenticationError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    data: RefreshRequest,
    auth_service: AuthServiceDep,
    db: DbSession,
) -> Response:
    try:
        auth_service.revoke_refresh_token(data.refresh_token)
    except AuthenticationError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc)) from exc
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/forgot-password", response_model=MessageResponse)
def forgot_password(
    data: ForgotPasswordRequest,
    request: Request,
    background_tasks: BackgroundTasks,
    auth_service: AuthServiceDep,
) -> MessageResponse:
    ip = _ip_bucket(request)
    enforce_rate_limit(
        f"forgot:ip:{ip}",
        max_requests=settings.rate_limit_forgot_ip_requests,
        window_seconds=settings.rate_limit_forgot_ip_window_seconds,
    )
    auth_service.request_password_reset(
        str(data.email),
        request,
        background_tasks=background_tasks,
    )
    return MessageResponse(
        message="Nếu email hợp lệ, hướng dẫn đặt lại mật khẩu đã được gửi."
    )


@router.post("/reset-password", status_code=status.HTTP_204_NO_CONTENT)
def reset_password(
    data: ResetPasswordRequest,
    request: Request,
    background_tasks: BackgroundTasks,
    auth_service: AuthServiceDep,
    db: DbSession,
) -> Response:
    ip = _ip_bucket(request)
    enforce_rate_limit(
        f"reset:ip:{ip}",
        max_requests=settings.rate_limit_reset_ip_requests,
        window_seconds=settings.rate_limit_reset_ip_window_seconds,
    )
    try:
        auth_service.reset_password(
            data.token,
            data.new_password,
            ip_address=extract_client_ip(request),
            background_tasks=background_tasks,
        )
    except PasswordResetError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired password reset token",
        ) from exc
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/providers", response_model=AuthProvidersResponse)
def get_auth_providers() -> AuthProvidersResponse:
    client_id = (settings.google_client_id or "").strip() or None
    google_enabled = bool(settings.google_oauth_enabled and client_id)
    return AuthProvidersResponse(
        google=GoogleProviderInfo(
            enabled=google_enabled,
            client_id=client_id if google_enabled else None,
        )
    )


@router.post("/google", response_model=TokenPair)
def google_login(
    data: GoogleLoginRequest,
    request: Request,
    auth_service: AuthServiceDep,
    db: DbSession,
) -> TokenPair:
    ip = _ip_bucket(request)
    enforce_rate_limit(
        f"google:ip:{ip}",
        max_requests=settings.rate_limit_google_ip_requests,
        window_seconds=settings.rate_limit_google_ip_window_seconds,
    )
    try:
        _, pair = auth_service.login_with_google(data.id_token, request)
        return pair
    except GoogleOAuthNotConfiguredError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except AuthenticationError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Could not complete Google sign-in",
        ) from exc

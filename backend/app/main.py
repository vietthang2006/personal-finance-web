from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.exc import DBAPIError, IntegrityError

from app.api.v1.router import router as api_v1_router
from app.core.config import settings
from app.core.errors import (
    AppError,
    app_error_handler,
    dbapi_error_handler,
    integrity_error_handler,
)

# Cấu hình CORS động từ Settings (CORS_ORIGINS)
origins = settings.cors_origins

SENSITIVE_NO_STORE_PREFIXES = (
    "/api/v1/auth",
    "/api/v1/users/me",
    "/api/v1/admin",
    "/api/v1/notifications",
    "/api/v1/dashboard",
)


async def security_headers_middleware(
    request: Request,
    call_next: Callable[[Request], Awaitable[Response]],
) -> Response:
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    response.headers.setdefault(
        "Permissions-Policy",
        "geolocation=(), microphone=(), camera=()",
    )
    if request.url.path.startswith(SENSITIVE_NO_STORE_PREFIXES):
        response.headers["Cache-Control"] = "no-store"
        response.headers["Pragma"] = "no-cache"
    return response


<<<<<<< HEAD
def create_app(
    *,
    debug: bool | None = None,
    cors_origins: list[str] | None = None,
) -> FastAPI:
=======
@asynccontextmanager
async def lifespan(_application: FastAPI) -> AsyncIterator[None]:
    scheduler = None
    if settings.market_sync_scheduler_enabled:
        from app.services.market_sync_service import create_market_sync_scheduler

        scheduler = create_market_sync_scheduler()
        scheduler.start()
    try:
        yield
    finally:
        if scheduler is not None:
            scheduler.shutdown(wait=False)


def create_app(*, debug: bool | None = None) -> FastAPI:
>>>>>>> origin/feat/ui-redesign-v5
    is_debug = settings.debug if debug is None else debug
    allow_origins = settings.cors_origins if cors_origins is None else list(cors_origins)
    if any(origin.strip() == "*" for origin in allow_origins):
        raise ValueError("CORS_ORIGINS must not contain wildcard '*' when credentials are enabled")
    application = FastAPI(
        title=settings.app_name,
        debug=is_debug,
        version="1.0.0",
        lifespan=lifespan,
        docs_url="/docs" if is_debug else None,
        redoc_url="/redoc" if is_debug else None,
        openapi_url="/openapi.json" if is_debug else None,
    )

    # Exception handlers
    application.add_exception_handler(AppError, app_error_handler)
    application.add_exception_handler(IntegrityError, integrity_error_handler)
    application.add_exception_handler(DBAPIError, dbapi_error_handler)

    application.middleware("http")(security_headers_middleware)

    application.add_middleware(
        CORSMiddleware,
        allow_origins=allow_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "Accept"],
        expose_headers=["Retry-After"],
    )

    application.include_router(api_v1_router, prefix="/api/v1")
    return application


app = create_app()


@app.get("/health", tags=["health"])
def health_check() -> dict[str, str]:
    return {"status": "ok"}

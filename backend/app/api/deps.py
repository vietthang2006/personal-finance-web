from functools import lru_cache
from typing import Annotated, Any
from uuid import UUID

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.security import InvalidTokenError, decode_token
from app.models.user import User
from app.repositories import (
    AccountBalanceHistoryRepository,
    AccountRepository,
    AttachmentRepository,
    AuditLogRepository,
    BudgetRepository,
    CategoryRepository,
    CurrencyRepository,
    DashboardRepository,
    GoalRepository,
    ImportRepository,
    InvestmentRepository,
    LoanRepository,
    NotificationRepository,
    OAuthAccountRepository,
    PasswordResetTokenRepository,
    TagRepository,
    TransactionRepository,
    TransferRepository,
    UserRepository,
    UserSessionRepository,
)
from app.services.account_service import AccountService
from app.services.admin_service import AdminService
from app.services.attachment_service import AttachmentService
from app.services.auth_service import AuthService
from app.services.budget_service import BudgetService
from app.services.category_service import CategoryService
from app.services.dashboard_service import DashboardService
from app.services.email_service import EmailService
from app.services.goal_service import GoalService
from app.services.google_oauth_service import GoogleOAuthService
from app.services.import_service import ImportService
from app.services.investment_service import InvestmentService
from app.services.loan_service import LoanService
from app.services.simulation_service import SimulationService
from app.services.notification_service import NotificationService
from app.services.tag_service import TagService
from app.services.transaction_service import TransactionService
from app.services.transfer_service import TransferService
from app.services.user_service import UserService

bearer_scheme = HTTPBearer(auto_error=False)
DbSession = Annotated[Session, Depends(get_db)]


def get_user_repository(db: DbSession) -> UserRepository:
    return UserRepository(db)


def get_user_session_repository(db: DbSession) -> UserSessionRepository:
    return UserSessionRepository(db)


def get_password_reset_token_repository(db: DbSession) -> PasswordResetTokenRepository:
    return PasswordResetTokenRepository(db)


def get_currency_repository(db: DbSession) -> CurrencyRepository:
    return CurrencyRepository(db)


def get_account_repository(db: DbSession) -> AccountRepository:
    return AccountRepository(db)


def get_account_balance_history_repository(db: DbSession) -> AccountBalanceHistoryRepository:
    return AccountBalanceHistoryRepository(db)


def get_category_repository(db: DbSession) -> CategoryRepository:
    return CategoryRepository(db)


def get_transaction_repository(db: DbSession) -> TransactionRepository:
    return TransactionRepository(db)


def get_transfer_repository(db: DbSession) -> TransferRepository:
    return TransferRepository(db)


def get_tag_repository(db: DbSession) -> TagRepository:
    return TagRepository(db)


def get_attachment_repository(db: DbSession) -> AttachmentRepository:
    return AttachmentRepository(db)


def get_import_repository(db: DbSession) -> ImportRepository:
    return ImportRepository(db)


def get_budget_repository(db: DbSession) -> BudgetRepository:
    return BudgetRepository(db)


def get_goal_repository(db: DbSession) -> GoalRepository:
    return GoalRepository(db)


def get_loan_repository(db: DbSession) -> LoanRepository:
    return LoanRepository(db)


def get_investment_repository(db: DbSession) -> InvestmentRepository:
    return InvestmentRepository(db)


def get_notification_repository(db: DbSession) -> NotificationRepository:
    return NotificationRepository(db)


def get_oauth_account_repository(db: DbSession) -> OAuthAccountRepository:
    return OAuthAccountRepository(db)


def get_audit_log_repository(db: DbSession) -> AuditLogRepository:
    return AuditLogRepository(db)


def get_dashboard_repository(db: DbSession) -> DashboardRepository:
    return DashboardRepository(db)


def get_email_service() -> EmailService:
    return EmailService()


def get_google_oauth_service() -> GoogleOAuthService:
    return GoogleOAuthService()


UserRepositoryDep = Annotated[UserRepository, Depends(get_user_repository)]
UserSessionRepositoryDep = Annotated[UserSessionRepository, Depends(get_user_session_repository)]
PasswordResetTokenRepositoryDep = Annotated[
    PasswordResetTokenRepository, Depends(get_password_reset_token_repository)
]
CurrencyRepositoryDep = Annotated[CurrencyRepository, Depends(get_currency_repository)]
AccountRepositoryDep = Annotated[AccountRepository, Depends(get_account_repository)]
AccountBalanceHistoryRepositoryDep = Annotated[
    AccountBalanceHistoryRepository, Depends(get_account_balance_history_repository)
]
CategoryRepositoryDep = Annotated[CategoryRepository, Depends(get_category_repository)]
TransactionRepositoryDep = Annotated[TransactionRepository, Depends(get_transaction_repository)]
TransferRepositoryDep = Annotated[TransferRepository, Depends(get_transfer_repository)]
TagRepositoryDep = Annotated[TagRepository, Depends(get_tag_repository)]
AttachmentRepositoryDep = Annotated[AttachmentRepository, Depends(get_attachment_repository)]
ImportRepositoryDep = Annotated[ImportRepository, Depends(get_import_repository)]
BudgetRepositoryDep = Annotated[BudgetRepository, Depends(get_budget_repository)]
GoalRepositoryDep = Annotated[GoalRepository, Depends(get_goal_repository)]
LoanRepositoryDep = Annotated[LoanRepository, Depends(get_loan_repository)]
InvestmentRepositoryDep = Annotated[InvestmentRepository, Depends(get_investment_repository)]
NotificationRepositoryDep = Annotated[NotificationRepository, Depends(get_notification_repository)]
OAuthAccountRepositoryDep = Annotated[OAuthAccountRepository, Depends(get_oauth_account_repository)]
AuditLogRepositoryDep = Annotated[AuditLogRepository, Depends(get_audit_log_repository)]
DashboardRepositoryDep = Annotated[DashboardRepository, Depends(get_dashboard_repository)]
EmailServiceDep = Annotated[EmailService, Depends(get_email_service)]
GoogleOAuthServiceDep = Annotated[GoogleOAuthService, Depends(get_google_oauth_service)]


def get_notification_service(
    db: DbSession,
    notification_repo: NotificationRepositoryDep,
    account_repo: AccountRepositoryDep,
) -> NotificationService:
    return NotificationService(
        db=db,
        notification_repo=notification_repo,
        account_repo=account_repo,
    )


NotificationServiceDep = Annotated[NotificationService, Depends(get_notification_service)]


def get_auth_service(
    db: DbSession,
    user_repo: UserRepositoryDep,
    session_repo: UserSessionRepositoryDep,
    currency_repo: CurrencyRepositoryDep,
    reset_token_repo: PasswordResetTokenRepositoryDep,
    audit_repo: AuditLogRepositoryDep,
    email_service: EmailServiceDep,
    oauth_repo: OAuthAccountRepositoryDep,
    google_oauth_service: GoogleOAuthServiceDep,
    notification_service: NotificationServiceDep,
) -> AuthService:
    return AuthService(
        db=db,
        user_repo=user_repo,
        session_repo=session_repo,
        currency_repo=currency_repo,
        reset_token_repo=reset_token_repo,
        audit_repo=audit_repo,
        email_service=email_service,
        oauth_repo=oauth_repo,
        google_oauth_service=google_oauth_service,
        notification_service=notification_service,
    )


def get_user_service(
    db: DbSession,
    user_repo: UserRepositoryDep,
    currency_repo: CurrencyRepositoryDep,
    session_repo: UserSessionRepositoryDep,
    audit_repo: AuditLogRepositoryDep,
    email_service: EmailServiceDep,
    notification_service: NotificationServiceDep,
) -> UserService:
    return UserService(
        db=db,
        user_repo=user_repo,
        currency_repo=currency_repo,
        session_repo=session_repo,
        audit_repo=audit_repo,
        email_service=email_service,
        notification_service=notification_service,
    )


def get_account_service(
    db: DbSession,
    account_repo: AccountRepositoryDep,
    history_repo: AccountBalanceHistoryRepositoryDep,
    currency_repo: CurrencyRepositoryDep,
    audit_repo: AuditLogRepositoryDep,
) -> AccountService:
    return AccountService(
        db=db,
        account_repo=account_repo,
        history_repo=history_repo,
        currency_repo=currency_repo,
        audit_repo=audit_repo,
    )


def get_category_service(
    db: DbSession,
    category_repo: CategoryRepositoryDep,
) -> CategoryService:
    return CategoryService(db=db, category_repo=category_repo)


def get_budget_service(
    db: DbSession,
    budget_repo: BudgetRepositoryDep,
    category_repo: CategoryRepositoryDep,
    notification_repo: NotificationRepositoryDep,
    audit_repo: AuditLogRepositoryDep,
    notification_service: NotificationServiceDep,
) -> BudgetService:
    return BudgetService(
        db=db,
        budget_repo=budget_repo,
        category_repo=category_repo,
        notification_repo=notification_repo,
        audit_repo=audit_repo,
        notification_service=notification_service,
    )


BudgetServiceDep = Annotated[BudgetService, Depends(get_budget_service)]


def get_transaction_service(
    db: DbSession,
    transaction_repo: TransactionRepositoryDep,
    account_repo: AccountRepositoryDep,
    category_repo: CategoryRepositoryDep,
    tag_repo: TagRepositoryDep,
    history_repo: AccountBalanceHistoryRepositoryDep,
    audit_repo: AuditLogRepositoryDep,
    attachment_repo: AttachmentRepositoryDep,
    budget_service: BudgetServiceDep,
) -> TransactionService:
    return TransactionService(
        db=db,
        transaction_repo=transaction_repo,
        account_repo=account_repo,
        category_repo=category_repo,
        tag_repo=tag_repo,
        history_repo=history_repo,
        audit_repo=audit_repo,
        attachment_repo=attachment_repo,
        budget_service=budget_service,
    )


def get_transfer_service(
    db: DbSession,
    transfer_repo: TransferRepositoryDep,
    account_repo: AccountRepositoryDep,
    history_repo: AccountBalanceHistoryRepositoryDep,
    audit_repo: AuditLogRepositoryDep,
    currency_repo: CurrencyRepositoryDep,
) -> TransferService:
    return TransferService(
        db=db,
        transfer_repo=transfer_repo,
        account_repo=account_repo,
        history_repo=history_repo,
        audit_repo=audit_repo,
        currency_repo=currency_repo,
    )


def get_tag_service(
    db: DbSession,
    tag_repo: TagRepositoryDep,
    transaction_repo: TransactionRepositoryDep,
) -> TagService:
    return TagService(
        db=db,
        tag_repo=tag_repo,
        transaction_repo=transaction_repo,
    )


@lru_cache(maxsize=4)
def _build_minio_client(endpoint: str, access_key: str, secret_key: str, secure: bool) -> Any:
    from minio import Minio

    return Minio(
        endpoint=endpoint,
        access_key=access_key,
        secret_key=secret_key,
        secure=secure,
    )


def _get_minio_client() -> Any | None:
    if not settings.minio_enabled:
        return None
    access_key = settings.minio_access_key or ""
    secret_key = (
        settings.minio_secret_key.get_secret_value()
        if settings.minio_secret_key is not None
        else ""
    )
    return _build_minio_client(
        settings.minio_endpoint,
        access_key,
        secret_key,
        settings.minio_secure,
    )


def get_attachment_service(
    db: DbSession,
    attachment_repo: AttachmentRepositoryDep,
    transaction_repo: TransactionRepositoryDep,
) -> AttachmentService:
    return AttachmentService(
        db=db,
        attachment_repo=attachment_repo,
        transaction_repo=transaction_repo,
        minio_client=_get_minio_client(),
        minio_bucket=settings.minio_bucket,
    )


def get_import_service(
    db: DbSession,
    import_repo: ImportRepositoryDep,
    account_repo: AccountRepositoryDep,
    transaction_repo: TransactionRepositoryDep,
    category_repo: CategoryRepositoryDep,
    notification_service: NotificationServiceDep,
) -> ImportService:
    return ImportService(
        db=db,
        import_repo=import_repo,
        account_repo=account_repo,
        transaction_repo=transaction_repo,
        category_repo=category_repo,
        notification_service=notification_service,
    )


AuthServiceDep = Annotated[AuthService, Depends(get_auth_service)]
UserServiceDep = Annotated[UserService, Depends(get_user_service)]
AccountServiceDep = Annotated[AccountService, Depends(get_account_service)]
CategoryServiceDep = Annotated[CategoryService, Depends(get_category_service)]
TransactionServiceDep = Annotated[TransactionService, Depends(get_transaction_service)]
TransferServiceDep = Annotated[TransferService, Depends(get_transfer_service)]
TagServiceDep = Annotated[TagService, Depends(get_tag_service)]
AttachmentServiceDep = Annotated[AttachmentService, Depends(get_attachment_service)]
ImportServiceDep = Annotated[ImportService, Depends(get_import_service)]


def get_goal_service(
    db: DbSession,
    goal_repo: GoalRepositoryDep,
    account_repo: AccountRepositoryDep,
    category_repo: CategoryRepositoryDep,
    transaction_repo: TransactionRepositoryDep,
    notification_repo: NotificationRepositoryDep,
    audit_repo: AuditLogRepositoryDep,
    budget_service: BudgetServiceDep,
    notification_service: NotificationServiceDep,
) -> GoalService:
    return GoalService(
        db=db,
        goal_repo=goal_repo,
        account_repo=account_repo,
        category_repo=category_repo,
        transaction_repo=transaction_repo,
        notification_repo=notification_repo,
        audit_repo=audit_repo,
        budget_service=budget_service,
        notification_service=notification_service,
    )


GoalServiceDep = Annotated[GoalService, Depends(get_goal_service)]


def get_loan_service(
    db: DbSession,
    loan_repo: LoanRepositoryDep,
    account_repo: AccountRepositoryDep,
    category_repo: CategoryRepositoryDep,
    transaction_repo: TransactionRepositoryDep,
    audit_repo: AuditLogRepositoryDep,
) -> LoanService:
    return LoanService(
        db=db,
        loan_repo=loan_repo,
        account_repo=account_repo,
        category_repo=category_repo,
        transaction_repo=transaction_repo,
        audit_repo=audit_repo,
    )


LoanServiceDep = Annotated[LoanService, Depends(get_loan_service)]


def get_investment_service(
    db: DbSession,
    investment_repo: InvestmentRepositoryDep,
    account_repo: AccountRepositoryDep,
    category_repo: CategoryRepositoryDep,
    transaction_repo: TransactionRepositoryDep,
    audit_repo: AuditLogRepositoryDep,
) -> InvestmentService:
    return InvestmentService(
        db=db,
        investment_repo=investment_repo,
        account_repo=account_repo,
        category_repo=category_repo,
        transaction_repo=transaction_repo,
        audit_repo=audit_repo,
    )


InvestmentServiceDep = Annotated[InvestmentService, Depends(get_investment_service)]


def get_simulation_service(
    investment_repo: InvestmentRepositoryDep,
    investment_service: InvestmentServiceDep,
    account_repo: AccountRepositoryDep,
    loan_repo: LoanRepositoryDep,
) -> SimulationService:
    return SimulationService(
        investment_repo=investment_repo,
        investment_service=investment_service,
        account_repo=account_repo,
        loan_repo=loan_repo,
    )


SimulationServiceDep = Annotated[SimulationService, Depends(get_simulation_service)]


def get_dashboard_service(
    db: DbSession,
    dashboard_repo: DashboardRepositoryDep,
    account_repo: AccountRepositoryDep,
    currency_repo: CurrencyRepositoryDep,
    budget_repo: BudgetRepositoryDep,
    goal_repo: GoalRepositoryDep,
    notification_repo: NotificationRepositoryDep,
    budget_service: BudgetServiceDep,
    loan_repo: LoanRepositoryDep,
    investment_service: InvestmentServiceDep,
) -> DashboardService:
    return DashboardService(
        db=db,
        dashboard_repo=dashboard_repo,
        account_repo=account_repo,
        currency_repo=currency_repo,
        budget_repo=budget_repo,
        goal_repo=goal_repo,
        notification_repo=notification_repo,
        budget_service=budget_service,
        loan_repo=loan_repo,
        investment_service=investment_service,
    )


DashboardServiceDep = Annotated[DashboardService, Depends(get_dashboard_service)]


def get_admin_service(
    db: DbSession,
    user_repo: UserRepositoryDep,
    session_repo: UserSessionRepositoryDep,
    category_repo: CategoryRepositoryDep,
    audit_repo: AuditLogRepositoryDep,
) -> AdminService:
    return AdminService(
        db=db,
        user_repo=user_repo,
        session_repo=session_repo,
        category_repo=category_repo,
        audit_repo=audit_repo,
    )


AdminServiceDep = Annotated[AdminService, Depends(get_admin_service)]


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    user_repo: UserRepositoryDep,
) -> User:
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Not authenticated",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if credentials is None:
        raise unauthorized
    try:
        payload = decode_token(credentials.credentials, "access")
        user_id = UUID(str(payload["sub"]))
        session_id = UUID(str(payload["sid"]))
    except (InvalidTokenError, ValueError, KeyError) as exc:
        raise unauthorized from exc

    user = user_repo.get_active_by_id_and_session(user_id, session_id)
    if user is None:
        raise unauthorized
    setattr(user, "_current_session_id", session_id)
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_role(role_code: str):
    def dependency(user: CurrentUser) -> User:
        if role_code not in {role.code for role in user.roles}:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")
        return user

    return dependency


AdminUser = Annotated[User, Depends(require_role("admin"))]

from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.account import Account
from app.models.budget import Budget
from app.models.goal import SavingsGoal
from app.models.import_batch import ImportBatch
from app.models.transaction import Transaction, TransactionCategory, TransactionSubcategory
from app.models.user import User, UserSession
from app.repositories import (
    AuditLogRepository,
    CategoryRepository,
    UserRepository,
    UserSessionRepository,
)
from app.schemas.admin import (
    AdminAuditLogItem,
    AdminAuditLogListResponse,
    AdminOverviewResources,
    AdminOverviewResponse,
    AdminOverviewSecurity,
    AdminOverviewUsers,
    AdminRevokeSessionsResponse,
    AdminSystemCategoryCreate,
    AdminSystemCategoryRead,
    AdminSystemCategoryUpdate,
    AdminSystemSubcategoryCreate,
    AdminSystemSubcategoryUpdate,
    AdminUserDetailResponse,
    AdminUserItem,
    AdminUserListResponse,
    AdminUserResourceSummary,
    AdminUserRolesUpdate,
    AdminUserRolesUpdateResponse,
    AdminUserStatusUpdate,
    AdminUserStatusUpdateResponse,
    AdminUserUpdate,
    AdminUserUpdateResponse,
)
from app.schemas.category import SubcategoryRead


PROTECTED_SYSTEM_CATEGORY_CODES = frozenset({"SAVING"})


class AdminServiceError(Exception):
    pass


class AdminNotFoundError(AdminServiceError):
    pass


class AdminConflictError(AdminServiceError):
    pass


class AdminValidationError(AdminServiceError):
    pass


class AdminService:
    def __init__(
        self,
        db: Session | None = None,
        user_repo: UserRepository | None = None,
        session_repo: UserSessionRepository | None = None,
        category_repo: CategoryRepository | None = None,
        audit_repo: AuditLogRepository | None = None,
    ) -> None:
        if db is not None:
            self.db = db
            self.user_repo = user_repo or UserRepository(db)
            self.session_repo = session_repo or UserSessionRepository(db)
            self.category_repo = category_repo or CategoryRepository(db)
            self.audit_repo = audit_repo or AuditLogRepository(db)
        elif user_repo is not None:
            self.user_repo = user_repo
            self.db = user_repo.db
            self.session_repo = session_repo or UserSessionRepository(self.db)
            self.category_repo = category_repo or CategoryRepository(self.db)
            self.audit_repo = audit_repo or AuditLogRepository(self.db)
        else:
            raise ValueError("Either db or repositories must be provided to AdminService")

    # ------------------------------------------------------------------
    # 1. System Overview
    # ------------------------------------------------------------------
    def get_overview(self) -> AdminOverviewResponse:
        now = datetime.now(timezone.utc)
        user_stats = self.user_repo.get_user_overview_stats(now=now)

        accounts_count = int(self.db.scalar(select(func.count()).select_from(Account)) or 0)
        transactions_count = int(self.db.scalar(select(func.count()).select_from(Transaction)) or 0)
        budgets_count = int(self.db.scalar(select(func.count()).select_from(Budget)) or 0)
        goals_count = int(self.db.scalar(select(func.count()).select_from(SavingsGoal)) or 0)
        import_batches_count = int(self.db.scalar(select(func.count()).select_from(ImportBatch)) or 0)

        since_24h = now - timedelta(hours=24)
        security_counts = self.audit_repo.count_actions_since(
            ["LOGIN_FAILED", "ACCOUNT_TEMP_LOCKED"],
            since=since_24h,
        )

        return AdminOverviewResponse(
            users=AdminOverviewUsers(**user_stats),
            resources=AdminOverviewResources(
                accounts=accounts_count,
                transactions=transactions_count,
                budgets=budgets_count,
                savings_goals=goals_count,
                import_batches=import_batches_count,
            ),
            security_last_24h=AdminOverviewSecurity(
                failed_logins=security_counts.get("LOGIN_FAILED", 0),
                temp_lockouts=security_counts.get("ACCOUNT_TEMP_LOCKED", 0),
            ),
        )

    # ------------------------------------------------------------------
    # 2. User & Session Management
    # ------------------------------------------------------------------
    def list_users(
        self,
        *,
        q: str | None = None,
        status: str | None = None,
        role: str | None = None,
        offset: int = 0,
        limit: int = 20,
    ) -> AdminUserListResponse:
        users, total = self.user_repo.list_users(
            q=q,
            status=status,
            role=role,
            offset=offset,
            limit=limit,
        )
        return AdminUserListResponse(
            total=total,
            offset=offset,
            limit=limit,
            items=[AdminUserItem.model_validate(user) for user in users],
        )

    def get_user_detail(self, user_id: UUID) -> AdminUserDetailResponse:
        user = self.user_repo.get_by_id_with_roles_and_oauth(user_id)
        if user is None:
            raise AdminNotFoundError("User not found")

        now = datetime.now(timezone.utc)
        active_sessions = int(
            self.db.scalar(
                select(func.count())
                .select_from(UserSession)
                .where(
                    UserSession.user_id == user.id,
                    UserSession.revoked_at.is_(None),
                    UserSession.expires_at > now,
                )
            )
            or 0
        )
        accounts = int(
            self.db.scalar(
                select(func.count()).select_from(Account).where(Account.user_id == user.id)
            )
            or 0
        )
        transactions = int(
            self.db.scalar(
                select(func.count()).select_from(Transaction).where(Transaction.user_id == user.id)
            )
            or 0
        )
        budgets = int(
            self.db.scalar(
                select(func.count()).select_from(Budget).where(Budget.user_id == user.id)
            )
            or 0
        )
        savings_goals = int(
            self.db.scalar(
                select(func.count()).select_from(SavingsGoal).where(SavingsGoal.user_id == user.id)
            )
            or 0
        )
        import_batches = int(
            self.db.scalar(
                select(func.count()).select_from(ImportBatch).where(ImportBatch.user_id == user.id)
            )
            or 0
        )

        base_item = AdminUserItem.model_validate(user)
        oauth_providers = sorted({acct.provider for acct in getattr(user, "oauth_accounts", [])})
        return AdminUserDetailResponse(
            **base_item.model_dump(),
            oauth_providers=oauth_providers,
            resources=AdminUserResourceSummary(
                active_sessions=active_sessions,
                accounts=accounts,
                transactions=transactions,
                budgets=budgets,
                savings_goals=savings_goals,
                import_batches=import_batches,
            ),
        )

    def update_user_status(
        self,
        admin: User,
        target_user_id: UUID,
        data: AdminUserStatusUpdate,
        *,
        ip_address: str | None = None,
    ) -> AdminUserStatusUpdateResponse:
        target = self.user_repo.get_by_id_for_update_with_roles(target_user_id)
        if target is None:
            raise AdminNotFoundError("User not found")

        if target.id == admin.id:
            raise AdminConflictError("Cannot change your own account status")

        old_status = target.status
        target_role_codes = {role.code for role in target.roles}
        if (
            data.status == "locked"
            and old_status == "active"
            and "admin" in target_role_codes
            and self.user_repo.count_active_admins() <= 1
        ):
            raise AdminConflictError("Cannot lock the last active administrator")

        revoked_sessions = 0
        target.status = data.status
        self.user_repo.update(target)

        if data.status == "locked":
            revoked_sessions = self.session_repo.revoke_all_by_user_id(target.id)

        self.audit_repo.log(
            action="ADMIN_USER_STATUS_UPDATED",
            entity_type="user",
            actor_id=admin.id,
            entity_id=str(target.id),
            changes={
                "old_status": old_status,
                "new_status": data.status,
                "reason": data.reason,
                "revoked_sessions": revoked_sessions,
            },
            ip_address=ip_address,
        )
        self.db.commit()
        self.db.refresh(target)

        return AdminUserStatusUpdateResponse(
            user=AdminUserItem.model_validate(target),
            revoked_sessions=revoked_sessions,
        )

    def update_user_roles(
        self,
        admin: User,
        target_user_id: UUID,
        data: AdminUserRolesUpdate,
        *,
        ip_address: str | None = None,
    ) -> AdminUserRolesUpdateResponse:
        target = self.user_repo.get_by_id_for_update_with_roles(target_user_id)
        if target is None:
            raise AdminNotFoundError("User not found")

        old_roles = sorted({role.code for role in target.roles})
        new_roles = sorted(set(data.roles))

        if target.id == admin.id and "admin" not in new_roles:
            raise AdminConflictError("Cannot remove admin role from yourself")

        removing_admin = "admin" in old_roles and "admin" not in new_roles
        if (
            removing_admin
            and target.status == "active"
            and self.user_repo.count_active_admins() <= 1
        ):
            raise AdminConflictError("Cannot demote the last active administrator")

        role_entities = self.user_repo.get_roles_by_codes(new_roles)
        found_codes = {role.code for role in role_entities}
        missing = sorted(set(new_roles) - found_codes)
        if missing:
            raise AdminValidationError(f"Unknown role(s): {', '.join(missing)}")

        target.roles = role_entities
        self.user_repo.update(target)

        revoked_sessions = 0
        if removing_admin:
            revoked_sessions = self.session_repo.revoke_all_by_user_id(target.id)

        self.audit_repo.log(
            action="ADMIN_USER_ROLES_UPDATED",
            entity_type="user",
            actor_id=admin.id,
            entity_id=str(target.id),
            changes={
                "old_roles": old_roles,
                "new_roles": new_roles,
                "revoked_sessions": revoked_sessions,
            },
            ip_address=ip_address,
        )
        self.db.commit()
        self.db.refresh(target)

        return AdminUserRolesUpdateResponse(
            user=AdminUserItem.model_validate(target),
            revoked_sessions=revoked_sessions,
        )

    def update_user(
        self,
        admin: User,
        target_user_id: UUID,
        data: AdminUserUpdate,
        *,
        ip_address: str | None = None,
    ) -> AdminUserUpdateResponse:
        target = self.user_repo.get_by_id_for_update_with_roles(target_user_id)
        if target is None:
            raise AdminNotFoundError("User not found")

        old_status = target.status
        old_roles = sorted({role.code for role in target.roles})
        new_roles = sorted(set(data.roles)) if data.roles is not None else None

        if data.status is not None and target.id == admin.id:
            raise AdminConflictError("Cannot change your own account status")

        if new_roles is not None and target.id == admin.id and "admin" not in new_roles:
            raise AdminConflictError("Cannot remove admin role from yourself")

        is_currently_active_admin = old_status == "active" and "admin" in old_roles
        locking_admin = data.status == "locked" and is_currently_active_admin
        removing_admin = new_roles is not None and "admin" in old_roles and "admin" not in new_roles

        if is_currently_active_admin and (locking_admin or removing_admin):
            if self.user_repo.count_active_admins() <= 1:
                if locking_admin:
                    raise AdminConflictError("Cannot lock the last active administrator")
                raise AdminConflictError("Cannot demote the last active administrator")

        role_entities = None
        if new_roles is not None:
            role_entities = self.user_repo.get_roles_by_codes(new_roles)
            found_codes = {role.code for role in role_entities}
            missing = sorted(set(new_roles) - found_codes)
            if missing:
                raise AdminValidationError(f"Unknown role(s): {', '.join(missing)}")

        if data.status is not None:
            target.status = data.status
        if role_entities is not None:
            target.roles = role_entities
        self.user_repo.update(target)

        revoked_sessions = 0
        if data.status == "locked" or removing_admin:
            revoked_sessions = self.session_repo.revoke_all_by_user_id(target.id)

        if data.status is not None:
            self.audit_repo.log(
                action="ADMIN_USER_STATUS_UPDATED",
                entity_type="user",
                actor_id=admin.id,
                entity_id=str(target.id),
                changes={
                    "old_status": old_status,
                    "new_status": data.status,
                    "reason": data.reason,
                    "revoked_sessions": revoked_sessions,
                },
                ip_address=ip_address,
            )

        if new_roles is not None:
            self.audit_repo.log(
                action="ADMIN_USER_ROLES_UPDATED",
                entity_type="user",
                actor_id=admin.id,
                entity_id=str(target.id),
                changes={
                    "old_roles": old_roles,
                    "new_roles": new_roles,
                    "revoked_sessions": revoked_sessions,
                },
                ip_address=ip_address,
            )

        self.db.commit()
        self.db.refresh(target)

        return AdminUserUpdateResponse(
            user=AdminUserItem.model_validate(target),
            revoked_sessions=revoked_sessions,
        )

    def revoke_user_sessions(
        self,
        admin: User,
        target_user_id: UUID,
        *,
        current_session_id: UUID | None = None,
        ip_address: str | None = None,
    ) -> AdminRevokeSessionsResponse:
        target = self.user_repo.get_by_id(target_user_id)
        if target is None:
            raise AdminNotFoundError("User not found")

        exclude_sid = current_session_id if target.id == admin.id else None
        revoked_sessions = self.session_repo.revoke_all_by_user_id(
            target.id,
            exclude_session_id=exclude_sid,
        )
        self.audit_repo.log(
            action="ADMIN_SESSIONS_REVOKED",
            entity_type="user",
            actor_id=admin.id,
            entity_id=str(target.id),
            changes={
                "revoked_sessions": revoked_sessions,
                "excluded_current_session": exclude_sid is not None,
            },
            ip_address=ip_address,
        )
        self.db.commit()
        return AdminRevokeSessionsResponse(
            user_id=target.id,
            revoked_sessions=revoked_sessions,
        )

    # ------------------------------------------------------------------
    # 3. System Categories & Subcategories (user_id IS NULL)
    # ------------------------------------------------------------------
    def list_system_categories(
        self,
        *,
        kind: str | None = None,
        include_inactive: bool = True,
    ) -> list[AdminSystemCategoryRead]:
        categories = self.category_repo.list_system_categories(
            kind=kind,
            include_inactive=include_inactive,
        )
        sub_map = self.category_repo.list_system_subcategories_for_categories(
            [cat.id for cat in categories],
            include_inactive=include_inactive,
        )
        result: list[AdminSystemCategoryRead] = []
        for cat in categories:
            subs = [SubcategoryRead.model_validate(s) for s in sub_map.get(cat.id, [])]
            item = AdminSystemCategoryRead.model_validate(cat)
            item.subcategories = subs
            result.append(item)
        return result

    def create_system_category(
        self,
        admin: User,
        data: AdminSystemCategoryCreate,
        *,
        ip_address: str | None = None,
    ) -> AdminSystemCategoryRead:
        if self.category_repo.system_code_exists(data.code, data.kind):
            raise AdminConflictError("System category code already exists for this kind")

        category = TransactionCategory(
            user_id=None,
            code=data.code,
            name=data.name,
            kind=data.kind,
            icon=data.icon,
            is_active=data.is_active,
        )
        self.category_repo.create_category(category)
        self.audit_repo.log(
            action="ADMIN_CATEGORY_CREATED",
            entity_type="transaction_category",
            actor_id=admin.id,
            entity_id=str(category.id),
            changes={
                "code": category.code,
                "name": category.name,
                "kind": category.kind,
                "icon": category.icon,
                "is_active": category.is_active,
            },
            ip_address=ip_address,
        )
        self.db.commit()
        self.db.refresh(category)

        item = AdminSystemCategoryRead.model_validate(category)
        item.subcategories = []
        return item

    def update_system_category(
        self,
        admin: User,
        category_id: int,
        data: AdminSystemCategoryUpdate,
        *,
        ip_address: str | None = None,
    ) -> AdminSystemCategoryRead:
        category = self.category_repo.get_system_category(category_id)
        if category is None:
            raise AdminNotFoundError("System category not found")

        if (
            data.is_active is False
            and (category.code or "").strip().upper() in PROTECTED_SYSTEM_CATEGORY_CODES
        ):
            raise AdminConflictError(
                f"Core system category '{category.code}' cannot be deactivated"
            )

        before = {
            "name": category.name,
            "icon": category.icon,
            "is_active": category.is_active,
        }
        if "name" in data.model_fields_set and data.name is not None:
            category.name = data.name
        if "icon" in data.model_fields_set:
            category.icon = data.icon
        if "is_active" in data.model_fields_set and data.is_active is not None:
            category.is_active = data.is_active

        self.category_repo.update(category)
        after = {
            "name": category.name,
            "icon": category.icon,
            "is_active": category.is_active,
        }
        self.audit_repo.log(
            action="ADMIN_CATEGORY_UPDATED",
            entity_type="transaction_category",
            actor_id=admin.id,
            entity_id=str(category.id),
            changes={"before": before, "after": after},
            ip_address=ip_address,
        )
        self.db.commit()
        self.db.refresh(category)

        subs = self.category_repo.list_system_subcategories_for_categories(
            [category.id],
            include_inactive=True,
        ).get(category.id, [])
        item = AdminSystemCategoryRead.model_validate(category)
        item.subcategories = [SubcategoryRead.model_validate(s) for s in subs]
        return item

    def create_system_subcategory(
        self,
        admin: User,
        category_id: int,
        data: AdminSystemSubcategoryCreate,
        *,
        ip_address: str | None = None,
    ) -> TransactionSubcategory:
        category = self.category_repo.get_system_category(category_id)
        if category is None:
            raise AdminNotFoundError("System category not found")

        if self.category_repo.system_subcategory_name_exists(category.id, data.name):
            raise AdminConflictError("System subcategory name already exists in this category")

        subcategory = TransactionSubcategory(
            category_id=category.id,
            user_id=None,
            name=data.name,
            is_active=data.is_active,
        )
        self.category_repo.create_subcategory(subcategory)
        self.audit_repo.log(
            action="ADMIN_SUBCATEGORY_CREATED",
            entity_type="transaction_subcategory",
            actor_id=admin.id,
            entity_id=str(subcategory.id),
            changes={
                "category_id": category.id,
                "name": subcategory.name,
                "is_active": subcategory.is_active,
            },
            ip_address=ip_address,
        )
        self.db.commit()
        self.db.refresh(subcategory)
        return subcategory

    def update_system_subcategory(
        self,
        admin: User,
        category_id: int,
        subcategory_id: int,
        data: AdminSystemSubcategoryUpdate,
        *,
        ip_address: str | None = None,
    ) -> TransactionSubcategory:
        category = self.category_repo.get_system_category(category_id)
        if category is None:
            raise AdminNotFoundError("System category not found")

        subcategory = self.category_repo.get_system_subcategory(category.id, subcategory_id)
        if subcategory is None:
            raise AdminNotFoundError("System subcategory not found")

        if data.name is not None and self.category_repo.system_subcategory_name_exists(
            category.id,
            data.name,
            exclude_id=subcategory.id,
        ):
            raise AdminConflictError("System subcategory name already exists in this category")

        before = {"name": subcategory.name, "is_active": subcategory.is_active}
        if data.name is not None:
            subcategory.name = data.name
        if data.is_active is not None:
            subcategory.is_active = data.is_active

        self.category_repo.update(subcategory)
        after = {"name": subcategory.name, "is_active": subcategory.is_active}
        self.audit_repo.log(
            action="ADMIN_SUBCATEGORY_UPDATED",
            entity_type="transaction_subcategory",
            actor_id=admin.id,
            entity_id=str(subcategory.id),
            changes={"category_id": category.id, "before": before, "after": after},
            ip_address=ip_address,
        )
        self.db.commit()
        self.db.refresh(subcategory)
        return subcategory

    # ------------------------------------------------------------------
    # 4. Audit Log Lookup
    # ------------------------------------------------------------------
    def list_audit_logs(
        self,
        *,
        action: str | None = None,
        entity_type: str | None = None,
        actor_id: UUID | None = None,
        q: str | None = None,
        from_dt: datetime | None = None,
        to_dt: datetime | None = None,
        offset: int = 0,
        limit: int = 50,
    ) -> AdminAuditLogListResponse:
        if from_dt is not None and to_dt is not None and from_dt > to_dt:
            raise AdminValidationError("from_dt must be less than or equal to to_dt")

        rows, total = self.audit_repo.list_logs(
            action=action,
            entity_type=entity_type,
            actor_id=actor_id,
            q=q,
            from_dt=from_dt,
            to_dt=to_dt,
            offset=offset,
            limit=limit,
        )
        items = [
            AdminAuditLogItem(
                id=log.id,
                actor_id=log.actor_id,
                actor_email=actor_email,
                actor_username=actor_username,
                action=log.action,
                entity_type=log.entity_type,
                entity_id=log.entity_id,
                changes=log.changes,
                ip_address=log.ip_address,
                created_at=log.created_at,
            )
            for log, actor_email, actor_username in rows
        ]
        return AdminAuditLogListResponse(
            total=total,
            offset=offset,
            limit=limit,
            items=items,
        )

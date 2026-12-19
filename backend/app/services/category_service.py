from uuid import UUID

from sqlalchemy.orm import Session

from app.models.transaction import TransactionCategory, TransactionSubcategory
from app.repositories import CategoryRepository
from app.schemas.category import (
    CategoryCreate,
    CategoryUpdate,
    SubcategoryCreate,
    SubcategoryUpdate,
)


class CategoryServiceError(Exception):
    pass


class CategoryNotFoundError(CategoryServiceError):
    pass


class CategoryConflictError(CategoryServiceError):
    pass


class CategoryValidationError(CategoryServiceError):
    pass


class CategoryService:
    def __init__(
        self,
        db: Session | None = None,
        category_repo: CategoryRepository | None = None,
    ) -> None:
        if category_repo is not None:
            self.category_repo = category_repo
            self.db = category_repo.db
        elif db is not None:
            self.db = db
            self.category_repo = CategoryRepository(db)
        else:
            raise ValueError("Either db or category_repo must be provided to CategoryService")

    def list_categories(
        self,
        user_id: UUID,
        kind: str | None = None,
        include_inactive: bool = False,
    ) -> list[TransactionCategory]:
        categories = self.category_repo.list_visible(user_id, kind, include_inactive)
        if not categories:
            return categories
        cat_ids = [c.id for c in categories if getattr(c, "id", None) is not None]
        subs_by_cat: dict[int, list[TransactionSubcategory]] = {}
        batch_fn = getattr(self.category_repo, "list_subcategories_for_categories", None)
        if callable(batch_fn) and cat_ids:
            res = batch_fn(cat_ids, include_inactive=include_inactive, user_id=user_id)
            if isinstance(res, dict):
                subs_by_cat = res
        for cat in categories:
            if cat.id in subs_by_cat:
                setattr(cat, "subcategories", subs_by_cat[cat.id])
            elif not isinstance(getattr(cat, "subcategories", None), list):
                setattr(cat, "subcategories", [])
        return categories

    def create_category(self, user_id: UUID, data: CategoryCreate) -> TransactionCategory:
        if data.code and self.category_repo.code_exists(data.code, data.kind, user_id):
            raise CategoryConflictError("Category code already exists")
        category = TransactionCategory(
            user_id=user_id,
            code=data.code,
            name=data.name,
            kind=data.kind,
            icon=data.icon,
        )
        self.category_repo.create_category(category)
        self.category_repo.commit()
        self.category_repo.refresh(category)
        return category

    def update_category(
        self, user_id: UUID, category_id: int, data: CategoryUpdate
    ) -> TransactionCategory:
        category = self.category_repo.get_visible(category_id, user_id)
        if category is None:
            raise CategoryNotFoundError("Category not found")
        if category.user_id is None:
            raise CategoryValidationError("System categories cannot be modified")
        if data.name is not None:
            category.name = data.name
        if data.icon is not None:
            category.icon = data.icon
        if data.is_active is not None:
            category.is_active = data.is_active
        self.category_repo.update(category)
        self.category_repo.commit()
        self.category_repo.refresh(category)
        return category

    def list_subcategories(
        self,
        user_id: UUID,
        category_id: int,
        include_inactive: bool = False,
    ) -> list[TransactionSubcategory]:
        category = self.category_repo.get_visible(category_id, user_id)
        if category is None:
            raise CategoryNotFoundError("Category not found")
        return self.category_repo.list_subcategories(
            category.id, include_inactive=include_inactive, user_id=user_id
        )

    def create_subcategory(
        self, user_id: UUID, category_id: int, data: SubcategoryCreate
    ) -> TransactionSubcategory:
        category = self.category_repo.get_visible(category_id, user_id)
        if category is None:
            raise CategoryNotFoundError("Category not found")
        if self.category_repo.subcategory_name_exists(category.id, data.name, user_id=user_id):
            raise CategoryConflictError("Subcategory name already exists")
        subcategory = TransactionSubcategory(
            category_id=category.id,
            user_id=user_id,
            name=data.name,
        )
        self.category_repo.create_subcategory(subcategory)
        self.category_repo.commit()
        self.category_repo.refresh(subcategory)
        return subcategory

    def update_subcategory(
        self,
        user_id: UUID,
        category_id: int,
        subcategory_id: int,
        data: SubcategoryUpdate,
    ) -> TransactionSubcategory:
        category = self.category_repo.get_visible(category_id, user_id)
        if category is None:
            raise CategoryNotFoundError("Category not found")
        subcategory = self.category_repo.get_subcategory(
            category.id, subcategory_id, user_id=user_id
        )
        if subcategory is None:
            raise CategoryNotFoundError("Subcategory not found")
        if subcategory.user_id is None or subcategory.user_id != user_id:
            raise CategoryValidationError("System subcategories are read-only")
        if data.name is not None:
            if self.category_repo.subcategory_name_exists(
                category.id, data.name, exclude_id=subcategory.id, user_id=user_id
            ):
                raise CategoryConflictError("Subcategory name already exists")
            subcategory.name = data.name
        if data.is_active is not None:
            subcategory.is_active = data.is_active
        self.category_repo.update(subcategory)
        self.category_repo.commit()
        self.category_repo.refresh(subcategory)
        return subcategory

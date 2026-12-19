import { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Pencil,
  Plus,
  RotateCcw,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  FormError,
  SegmentedControl,
} from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { getCategoryVisual } from "@/shared/lib/categoryColors";
import { translateCategoryName } from "@/shared/lib/categoryLabels";
import { formatPlural } from "@/shared/lib/formatPlural";
import { getAdminErrorMessage } from "../errorMessages";
import {
  useAdminCategories,
  useCreateAdminCategory,
  useCreateAdminSubcategory,
  useUpdateAdminCategory,
  useUpdateAdminSubcategory,
} from "../hooks";
import SystemCategoryFormModal from "./SystemCategoryFormModal";
import SystemSubcategoryFormModal from "./SystemSubcategoryFormModal";

function ToggleSwitch({ checked, disabled, title, onChange, ariaLabel }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      title={title}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={[
        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-45",
        checked ? "bg-brand-600" : "bg-border-strong",
      ].join(" ")}
    >
      <span
        className={[
          "inline-block size-4 transform rounded-full bg-white shadow-xs transition-transform duration-200",
          checked ? "translate-x-6" : "translate-x-1",
        ].join(" ")}
      />
    </button>
  );
}

export default function AdminCategoriesTab({ onForbidden }) {
  const { lang } = useI18n();
  const isEn = lang === "en";

  const [kindFilter, setKindFilter] = useState("expense");
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [categoryModal, setCategoryModal] = useState(null);
  const [subModal, setSubModal] = useState(null);
  const [modalError, setModalError] = useState(null);
  const [inlineError, setInlineError] = useState(null);

  const categoriesQuery = useAdminCategories({
    kind: kindFilter,
    includeInactive: true,
  });

  const createCategory = useCreateAdminCategory();
  const updateCategory = useUpdateAdminCategory();
  const createSubcategory = useCreateAdminSubcategory();
  const updateSubcategory = useUpdateAdminSubcategory();

  if (categoriesQuery.error?.status === 403 && onForbidden) {
    onForbidden();
  }

  const categories = Array.isArray(categoriesQuery.data)
    ? categoriesQuery.data
    : [];

  function toggleExpand(id) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleToggleCategoryActive(cat, nextActive) {
    setInlineError(null);
    try {
      await updateCategory.mutateAsync({
        categoryId: cat.id,
        data: { is_active: nextActive },
      });
    } catch (err) {
      if (err?.status === 403 && onForbidden) onForbidden();
      setInlineError(getAdminErrorMessage(err, isEn));
    }
  }

  async function handleToggleSubcategoryActive(catId, sub, nextActive) {
    setInlineError(null);
    try {
      await updateSubcategory.mutateAsync({
        categoryId: catId,
        subcategoryId: sub.id,
        data: { is_active: nextActive },
      });
    } catch (err) {
      if (err?.status === 403 && onForbidden) onForbidden();
      setInlineError(getAdminErrorMessage(err, isEn));
    }
  }

  async function handleCategorySubmit(payload) {
    setModalError(null);
    try {
      if (categoryModal.mode === "create") {
        await createCategory.mutateAsync(payload);
      } else {
        await updateCategory.mutateAsync({
          categoryId: categoryModal.category.id,
          data: payload,
        });
      }
      setCategoryModal(null);
    } catch (err) {
      if (err?.status === 403 && onForbidden) onForbidden();
      setModalError(getAdminErrorMessage(err, isEn));
    }
  }

  async function handleSubcategorySubmit(payload) {
    setModalError(null);
    try {
      if (subModal.mode === "create") {
        await createSubcategory.mutateAsync({
          categoryId: subModal.category.id,
          data: payload,
        });
      } else {
        await updateSubcategory.mutateAsync({
          categoryId: subModal.category.id,
          subcategoryId: subModal.subcategory.id,
          data: payload,
        });
      }
      setSubModal(null);
    } catch (err) {
      if (err?.status === 403 && onForbidden) onForbidden();
      setModalError(getAdminErrorMessage(err, isEn));
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          size="md"
          options={[
            { value: "expense", label: isEn ? "Expense" : "Chi tiêu" },
            { value: "income", label: isEn ? "Income" : "Thu nhập" },
          ]}
          value={kindFilter}
          onChange={setKindFilter}
          ariaLabel={isEn ? "Filter system categories" : "Lọc loại danh mục"}
        />

        <Button
          variant="primary"
          size="sm"
          onClick={() => {
            setModalError(null);
            setCategoryModal({ mode: "create" });
          }}
        >
          <Plus className="size-4" aria-hidden="true" />
          <span>{isEn ? "Add system category" : "Thêm danh mục hệ thống"}</span>
        </Button>
      </div>

      <FormError message={inlineError} />

      {categoriesQuery.isLoading ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <Card key={i} padding="sm">
              <div className="h-12 w-full rounded-[10px] skeleton-shimmer" />
            </Card>
          ))}
        </div>
      ) : categoriesQuery.isError ? (
        <Card padding="md" className="text-center">
          <p className="text-sm font-medium text-danger">
            {getAdminErrorMessage(categoriesQuery.error, isEn)}
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-4"
            onClick={() => categoriesQuery.refetch()}
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span>{isEn ? "Retry" : "Thử lại"}</span>
          </Button>
        </Card>
      ) : categories.length === 0 ? (
        <Card padding="md" className="text-center text-sm text-ink-muted">
          {isEn ? "No system categories found." : "Chưa có danh mục hệ thống nào."}
        </Card>
      ) : (
        <div className="space-y-3">
          {categories.map((cat) => {
            const isSavingCore =
              String(cat.code || "").toUpperCase() === "SAVING";
            const isExpanded = expandedIds.has(cat.id);
            const subs = Array.isArray(cat.subcategories)
              ? cat.subcategories
              : [];
            const displayName = translateCategoryName(cat.name, cat.code, lang);
            const visual = getCategoryVisual(cat.name || cat.code);
            const CatIcon = visual.Icon;

            return (
              <Card key={cat.id} padding="none" className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <button
                      type="button"
                      onClick={() => toggleExpand(cat.id)}
                      aria-expanded={isExpanded}
                      aria-label={
                        isExpanded
                          ? isEn
                            ? `Collapse ${displayName}`
                            : `Thu gọn ${displayName}`
                          : isEn
                            ? `Expand ${displayName}`
                            : `Mở rộng ${displayName}`
                      }
                      title={
                        isExpanded
                          ? isEn
                            ? "Collapse subcategories"
                            : "Thu gọn danh mục con"
                          : isEn
                            ? "Expand subcategories"
                            : "Xem danh mục con"
                      }
                      className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-[8px] border border-border bg-surface-2 text-ink-secondary transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-ink-primary"
                    >
                      {isExpanded ? (
                        <ChevronDown className="size-4" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="size-4" aria-hidden="true" />
                      )}
                    </button>

                    <span
                      style={{
                        backgroundColor: visual.bg,
                        borderColor: visual.border,
                        color: visual.hex,
                      }}
                      className="flex size-9 shrink-0 items-center justify-center rounded-[10px] border"
                      aria-hidden="true"
                    >
                      <CatIcon className="size-4" strokeWidth={1.9} />
                    </span>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p
                          title={cat.code}
                          className="truncate text-sm font-semibold text-ink-primary"
                        >
                          {displayName}
                        </p>
                        {!cat.is_active && (
                          <Badge variant="neutral" size="sm">
                            {isEn ? "Hidden" : "Đang ẩn"}
                          </Badge>
                        )}
                        {isSavingCore && (
                          <Badge variant="brand" size="sm">
                            {isEn ? "Core (Goals)" : "Lõi (Mục tiêu)"}
                          </Badge>
                        )}
                      </div>
                      <p className="mt-0.5 text-[13px] text-ink-muted">
                        {formatPlural(
                          subs.length,
                          { enOne: "subcategory", enOther: "subcategories", vi: "danh mục con" },
                          lang
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setModalError(null);
                        setSubModal({ mode: "create", category: cat });
                      }}
                    >
                      <Plus className="size-3.5" aria-hidden="true" />
                      <span>{isEn ? "Subcategory" : "Thêm con"}</span>
                    </Button>

                    <button
                      type="button"
                      onClick={() => {
                        setModalError(null);
                        setCategoryModal({ mode: "edit", category: cat });
                      }}
                      aria-label={isEn ? `Edit ${displayName}` : `Sửa danh mục ${displayName}`}
                      title={isEn ? "Edit category" : "Sửa danh mục"}
                      className="inline-flex size-8 cursor-pointer items-center justify-center rounded-[8px] border border-border bg-surface-2 text-ink-secondary transition-colors hover:border-border-strong hover:bg-surface-hover hover:text-ink-primary"
                    >
                      <Pencil className="size-3.5" aria-hidden="true" />
                    </button>

                    <ToggleSwitch
                      checked={Boolean(cat.is_active)}
                      disabled={
                        (isSavingCore && cat.is_active) ||
                        updateCategory.isPending
                      }
                      ariaLabel={
                        isEn
                          ? `Toggle ${cat.name} active`
                          : `Bật/tắt ${cat.name}`
                      }
                      title={
                        isSavingCore
                          ? isEn
                            ? "Core SAVING category cannot be deactivated because Savings Goals depend on it."
                            : "Không thể tắt danh mục lõi SAVING vì Module Mục tiêu tiết kiệm phụ thuộc trực tiếp."
                          : cat.is_active
                            ? isEn
                              ? "Hide category"
                              : "Ẩn danh mục"
                            : isEn
                              ? "Activate category"
                              : "Kích hoạt danh mục"
                      }
                      onChange={(val) => handleToggleCategoryActive(cat, val)}
                    />
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-border-soft bg-surface/50 px-5 py-3.5">
                    {subs.length === 0 ? (
                      <p className="text-[13px] text-ink-muted">
                        {isEn
                          ? "No subcategories yet."
                          : "Chưa có danh mục con nào."}
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {subs.map((sub) => (
                          <li
                            key={sub.id}
                            className="flex items-center justify-between gap-3 rounded-[10px] border border-border-soft bg-shell px-3.5 py-2.5"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span className="truncate text-sm font-medium text-ink-primary">
                                {sub.name}
                              </span>
                              {!sub.is_active && (
                                <Badge variant="neutral" size="sm">
                                  {isEn ? "Hidden" : "Đang ẩn"}
                                </Badge>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setModalError(null);
                                  setSubModal({
                                    mode: "edit",
                                    category: cat,
                                    subcategory: sub,
                                  });
                                }}
                                title={
                                  isEn ? "Edit subcategory" : "Sửa danh mục con"
                                }
                                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-[7px] border border-border bg-surface text-ink-secondary transition-colors hover:border-border-strong hover:bg-brand-50 hover:text-brand-700"
                              >
                                <Pencil className="size-3.5" aria-hidden="true" />
                              </button>

                              <ToggleSwitch
                                checked={Boolean(sub.is_active)}
                                disabled={updateSubcategory.isPending}
                                ariaLabel={
                                  isEn
                                    ? `Toggle ${sub.name} active`
                                    : `Bật/tắt ${sub.name}`
                                }
                                onChange={(val) =>
                                  handleToggleSubcategoryActive(cat.id, sub, val)
                                }
                              />
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {categoryModal && (
        <SystemCategoryFormModal
          mode={categoryModal.mode}
          initialCategory={categoryModal.category ?? null}
          defaultKind={kindFilter}
          isPending={createCategory.isPending || updateCategory.isPending}
          errorMessage={modalError}
          onSubmit={handleCategorySubmit}
          onClose={() => {
            setCategoryModal(null);
            setModalError(null);
          }}
        />
      )}

      {subModal && (
        <SystemSubcategoryFormModal
          mode={subModal.mode}
          categoryName={subModal.category?.name}
          initialSubcategory={subModal.subcategory ?? null}
          isPending={createSubcategory.isPending || updateSubcategory.isPending}
          errorMessage={modalError}
          onSubmit={handleSubcategorySubmit}
          onClose={() => {
            setSubModal(null);
            setModalError(null);
          }}
        />
      )}
    </div>
  );
}

import { useState } from "react";
import { ChevronDown, ChevronUp, Folder, Pencil, PiggyBank, Plus } from "lucide-react";
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  FormError,
  Input,
  SegmentedControl,
  Select,
  Spinner,
} from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { TRANSACTION_KINDS } from "../constants";
import { transactionErrorMessage } from "../errorMessages";
import {
  useCategories,
  useCreateCategory,
  useCreateSubcategory,
  useSubcategories,
  useUpdateCategory,
  useUpdateSubcategory,
} from "../hooks";

function SubcategoryItem({ categoryId, subcategory, onError }) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(subcategory.name);
  const updateSubMutation = useUpdateSubcategory();
  const canEdit = subcategory.user_id !== null && subcategory.user_id !== undefined;

  function handleSaveRename(e) {
    e.preventDefault();
    if (!canEdit) return;
    const trimmed = draftName.trim();
    if (!trimmed || trimmed === subcategory.name) {
      setIsEditing(false);
      setDraftName(subcategory.name);
      return;
    }
    onError("");
    updateSubMutation.mutate(
      {
        categoryId,
        subcategoryId: subcategory.id,
        data: { name: trimmed },
      },
      {
        onSuccess: () => setIsEditing(false),
        onError: (err) => onError(transactionErrorMessage(err)),
      }
    );
  }

  function handleToggleActive() {
    if (!canEdit) return;
    onError("");
    updateSubMutation.mutate(
      {
        categoryId,
        subcategoryId: subcategory.id,
        data: { is_active: !subcategory.is_active },
      },
      {
        onError: (err) => onError(transactionErrorMessage(err)),
      }
    );
  }

  if (isEditing && canEdit) {
    return (
      <form
        onSubmit={handleSaveRename}
        className="inline-flex items-center gap-1.5 rounded-[10px] border border-border-strong bg-shell px-2.5 py-1 shadow-xs"
      >
        <input
          type="text"
          value={draftName}
          onChange={(e) => setDraftName(e.target.value)}
          maxLength={80}
          className="h-7 w-36 rounded-[10px] border border-border bg-surface px-2.5 text-xs text-ink-primary focus:outline-none"
          aria-label="Tên danh mục con"
          autoFocus
        />
        <Button
          type="submit"
          size="sm"
          className="h-7 px-3 text-xs"
          loading={updateSubMutation.isPending}
        >
          {isEn ? "Save" : "Lưu"}
        </Button>
        <button
          type="button"
          onClick={() => {
            setIsEditing(false);
            setDraftName(subcategory.name);
          }}
          className="cursor-pointer rounded-[7px] px-2 py-1 text-xs font-medium text-ink-secondary hover:bg-brand-50 hover:text-ink-primary"
        >
          {isEn ? "Cancel" : "Hủy"}
        </button>
      </form>
    );
  }

  return (
    <div
      className={[
        "inline-flex items-center gap-2 rounded-[10px] border border-border-soft bg-shell px-3.5 py-1.5 text-xs shadow-2xs",
        !subcategory.is_active ? "opacity-65" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <span className="font-medium text-ink-primary">
        {subcategory.name}
        {!subcategory.is_active && (
          <span className="ml-1 text-ink-muted">
            {isEn ? "(hidden)" : "(đã ẩn)"}
          </span>
        )}
      </span>

      {canEdit ? (
        <>
          <span className="h-3 w-px bg-border-soft" aria-hidden="true" />

          <button
            type="button"
            onClick={() => {
              setDraftName(subcategory.name);
              setIsEditing(true);
            }}
            className="cursor-pointer text-xs font-medium text-ink-secondary hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-600"
          >
            {isEn ? "Edit" : "Sửa"}
          </button>

          <button
            type="button"
            disabled={updateSubMutation.isPending}
            onClick={handleToggleActive}
            className="cursor-pointer text-xs font-medium text-ink-secondary hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-brand-600 disabled:opacity-50"
          >
            {subcategory.is_active
              ? isEn
                ? "Hide"
                : "Ẩn"
              : isEn
                ? "Show"
                : "Hiện"}
          </button>
        </>
      ) : (
        <span className="text-[11px] text-ink-muted">
          {isEn ? "Default" : "Mặc định"}
        </span>
      )}
    </div>
  );
}

function CategoryRow({ category, onEdit }) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [expanded, setExpanded] = useState(false);
  const [subName, setSubName] = useState("");
  const [subError, setSubError] = useState("");

  const { data: subcategories = [], isLoading } = useSubcategories(
    expanded ? category.id : null,
    true
  );
  const createSubMutation = useCreateSubcategory();
  const updateCatMutation = useUpdateCategory();

  const isSystem = category.user_id === null;
  const isExpense = category.kind === "expense";

  function handleAddSub(e) {
    e.preventDefault();
    const name = subName.trim();
    if (!name) return;
    setSubError("");
    createSubMutation.mutate(
      { categoryId: category.id, data: { name } },
      {
        onSuccess: () => setSubName(""),
        onError: (err) => setSubError(transactionErrorMessage(err)),
      }
    );
  }

  function handleToggleActive() {
    updateCatMutation.mutate({
      categoryId: category.id,
      data: { is_active: !category.is_active },
    });
  }

  return (
    <div className="px-5 py-4 transition-colors duration-200 hover:bg-shell/75">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar
            icon={
              category.icon === "piggy-bank" ? (
                <PiggyBank className="size-4" strokeWidth={1.75} />
              ) : category.icon && !/^[a-z0-9_-]+$/i.test(category.icon) ? (
                <span className="text-base">{category.icon}</span>
              ) : (
                <Folder strokeWidth={1.75} />
              )
            }
            tone={isExpense ? "expense" : "income"}
            size="sm"
          />

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-ink-primary">{category.name}</span>
              <Badge variant={isExpense ? "expense" : "income"}>
                {isExpense
                  ? isEn
                    ? "Expense"
                    : "Chi tiêu"
                  : isEn
                    ? "Income"
                    : "Thu nhập"}
              </Badge>
              {!category.is_active && (
                <Badge variant="neutral">{isEn ? "Hidden" : "Đã ẩn"}</Badge>
              )}
            </div>

            <p className="mt-0.5 text-xs text-ink-muted">
              {isSystem ? (isEn ? "System" : "Hệ thống") : isEn ? "Personal" : "Cá nhân"}
              {category.code ? ` · ${category.code}` : ""}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? (
              <ChevronUp className="size-3.5" strokeWidth={2} aria-hidden="true" />
            ) : (
              <ChevronDown className="size-3.5" strokeWidth={2} aria-hidden="true" />
            )}
            <span>
              {expanded
                ? isEn
                  ? "Collapse"
                  : "Thu gọn"
                : isEn
                  ? "Subcategories"
                  : "Danh mục con"}
            </span>
          </Button>
          {!isSystem && (
            <>
              <Button variant="ghost" size="sm" onClick={() => onEdit(category)}>
                <Pencil className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>{isEn ? "Edit" : "Sửa"}</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                loading={updateCatMutation.isPending}
                onClick={handleToggleActive}
              >
                {category.is_active
                  ? isEn
                    ? "Hide"
                    : "Ẩn"
                  : isEn
                    ? "Show"
                    : "Hiện"}
              </Button>
            </>
          )}
        </div>
      </div>

      {expanded && (
        <div className="mt-4 rounded-[10px] border border-border-soft bg-brand-50/70 p-4">
          {isLoading ? (
            <Spinner label={isEn ? "Loading subcategories…" : "Đang tải danh mục con…"} />
          ) : (
            <div className="space-y-3">
              {subcategories.length === 0 ? (
                <p className="text-xs text-ink-muted">
                  {isEn ? "No subcategories yet." : "Chưa có danh mục con nào."}
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {subcategories.map((sub) => (
                    <SubcategoryItem
                      key={sub.id}
                      categoryId={category.id}
                      subcategory={sub}
                      onError={setSubError}
                    />
                  ))}
                </div>
              )}

              <FormError message={subError} />

              <form onSubmit={handleAddSub} className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  maxLength={80}
                  placeholder={isEn ? "New subcategory name…" : "Tên danh mục con mới…"}
                  className="h-9 min-w-52 flex-1 rounded-[10px] border border-border bg-shell px-4 text-xs text-ink-primary placeholder:text-ink-muted focus:border-border-focus focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
                <Button
                  type="submit"
                  variant="secondary"
                  size="sm"
                  loading={createSubMutation.isPending}
                  disabled={!subName.trim()}
                >
                  <Plus className="size-3.5" strokeWidth={2} aria-hidden="true" />
                  <span>{isEn ? "Add subcategory" : "Thêm mục con"}</span>
                </Button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const CODE_RE = /^[a-z0-9_]{2,50}$/;

export default function CategoriesTab() {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [kindFilter, setKindFilter] = useState("");
  const [includeInactive, setIncludeInactive] = useState(false);

  const [editing, setEditing] = useState(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [kind, setKind] = useState("expense");
  const [icon, setIcon] = useState("");
  const [formError, setFormError] = useState("");

  const {
    data: categories = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useCategories({
    kind: kindFilter || undefined,
    includeInactive,
  });

  const createMutation = useCreateCategory();
  const updateMutation = useUpdateCategory();

  function startEdit(cat) {
    setEditing(cat);
    setName(cat.name);
    setCode(cat.code ?? "");
    setKind(cat.kind);
    setIcon(cat.icon ?? "");
    setFormError("");
  }

  function resetForm() {
    setEditing(null);
    setName("");
    setCode("");
    setKind("expense");
    setIcon("");
    setFormError("");
  }

  function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    const trimmed = name.trim();
    if (!trimmed) {
      setFormError(
        isEn ? "Please enter a category name" : "Vui lòng nhập tên danh mục"
      );
      return;
    }

    const normalizedCode = code.trim().toLowerCase();
    if (!editing && normalizedCode && !CODE_RE.test(normalizedCode)) {
      setFormError(
        isEn
          ? "Code must be 2–50 characters using lowercase letters, digits, or underscores (_)"
          : "Mã code phải từ 2–50 ký tự gồm chữ thường, số hoặc dấu gạch dưới (_)"
      );
      return;
    }

    if (editing) {
      updateMutation.mutate(
        {
          categoryId: editing.id,
          data: { name: trimmed, icon: icon.trim() || null },
        },
        {
          onSuccess: () => resetForm(),
          onError: (err) => setFormError(transactionErrorMessage(err)),
        }
      );
    } else {
      createMutation.mutate(
        {
          name: trimmed,
          code: normalizedCode || null,
          kind,
          icon: icon.trim() || null,
        },
        {
          onSuccess: () => resetForm(),
          onError: (err) => setFormError(transactionErrorMessage(err)),
        }
      );
    }
  }

  return (
    <div className="space-y-5">
      <Card as="form" onSubmit={handleSubmit} tint="default" padding="md">
        <h3 className="mb-4 text-base font-semibold tracking-[-0.01em] text-ink-primary">
          {editing
            ? isEn
              ? `Edit category: ${editing.name}`
              : `Sửa danh mục: ${editing.name}`
            : isEn
              ? "Create personal category"
              : "Tạo danh mục cá nhân mới"}
        </h3>
        <FormError message={formError} />
        <div className="grid grid-cols-1 items-end gap-3.5 sm:grid-cols-5">
          <div className="sm:col-span-2">
            <Input
              label={isEn ? "Category name *" : "Tên danh mục *"}
              placeholder={
                isEn
                  ? "e.g. Coffee, Pets, Bonus…"
                  : "Ví dụ: Cafe, Thú cưng, Thưởng…"
              }
              className="bg-shell"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <Input
              label={isEn ? "Code (optional)" : "Mã code (tùy chọn)"}
              placeholder={isEn ? "e.g. pet_care" : "vd: pet_care"}
              className="bg-shell"
              value={code}
              disabled={Boolean(editing)}
              onChange={(e) => setCode(e.target.value)}
            />
          </div>
          <div>
            <Select
              id="cat-kind"
              label={isEn ? "Type" : "Loại"}
              containerClassName="mb-4"
              className="bg-shell"
              value={kind}
              disabled={Boolean(editing)}
              onChange={(e) => setKind(e.target.value)}
            >
              {TRANSACTION_KINDS.map((k) => (
                <option key={k.value} value={k.value}>
                  {isEn ? (k.value === "expense" ? "Expense" : "Income") : k.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Input
              label={isEn ? "Icon (optional)" : "Ký hiệu (tùy chọn)"}
              placeholder={isEn ? "Optional" : "Tùy chọn"}
              className="bg-shell"
              value={icon}
              onChange={(e) => setIcon(e.target.value)}
            />
          </div>
        </div>
        <div className="flex justify-end gap-2.5">
          {editing && (
            <Button variant="secondary" onClick={resetForm}>
              {isEn ? "Cancel" : "Hủy sửa"}
            </Button>
          )}
          <Button
            type="submit"
            loading={createMutation.isPending || updateMutation.isPending}
          >
            <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
            <span>
              {editing
                ? isEn
                  ? "Save changes"
                  : "Lưu thay đổi"
                : isEn
                  ? "Add category"
                  : "Thêm danh mục"}
            </span>
          </Button>
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          ariaLabel={isEn ? "Filter categories by type" : "Lọc danh mục theo loại"}
          size="sm"
          options={[
            { value: "", label: isEn ? "All" : "Tất cả" },
            { value: "expense", label: isEn ? "Expense" : "Chi tiêu" },
            { value: "income", label: isEn ? "Income" : "Thu nhập" },
          ]}
          value={kindFilter}
          onChange={setKindFilter}
        />

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-[10px] border border-border bg-brand-50 px-3.5 py-2 text-xs font-semibold text-ink-secondary select-none hover:border-border-strong hover:text-ink-primary">
          <input
            type="checkbox"
            checked={includeInactive}
            onChange={(e) => setIncludeInactive(e.target.checked)}
            className="size-3.5 rounded accent-brand-600"
          />
          <span>{isEn ? "Show hidden categories" : "Hiện danh mục đã ẩn"}</span>
        </label>
      </div>

      {isLoading && (
        <Spinner label={isEn ? "Loading categories…" : "Đang tải danh mục…"} />
      )}
      {isError && (
        <ErrorState message={transactionErrorMessage(error)} onRetry={() => refetch()} />
      )}
      {!isLoading && !isError && categories.length === 0 && (
        <EmptyState text={isEn ? "No categories found." : "Không có danh mục nào."} />
      )}
      {!isLoading && !isError && categories.length > 0 && (
        <Card tint="default" padding="none" className="divide-y divide-border-soft/60">
          {categories.map((cat) => (
            <CategoryRow key={cat.id} category={cat} onEdit={startEdit} />
          ))}
        </Card>
      )}
    </div>
  );
}

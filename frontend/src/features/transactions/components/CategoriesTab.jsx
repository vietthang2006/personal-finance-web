import { useState } from "react";
import {
  Button,
  EmptyState,
  ErrorState,
  FormError,
  Input,
  Select,
  Spinner,
} from "@/shared/components";
import { TRANSACTION_KIND_MAP, TRANSACTION_KINDS } from "../constants";
import { transactionErrorMessage } from "../errorMessages";
import {
  useCategories,
  useCreateCategory,
  useCreateSubcategory,
  useSubcategories,
  useUpdateCategory,
} from "../hooks";

function CategoryRow({ category, onEdit }) {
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
  const kindInfo = TRANSACTION_KIND_MAP[category.kind] ?? {
    label: category.kind,
    badgeClass: "border-border bg-surface-subtle text-ink-secondary",
  };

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
    <div className="px-4 py-3.5 transition-colors hover:bg-surface-hover/40">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {category.icon && <span className="text-base">{category.icon}</span>}
          <span className="font-medium text-ink-primary">{category.name}</span>
          <span
            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${kindInfo.badgeClass}`}
          >
            {kindInfo.label}
          </span>
          {isSystem ? (
            <span className="inline-flex items-center rounded-md border border-border bg-surface-subtle px-2 py-0.5 text-xs text-ink-secondary">
              Hệ thống
            </span>
          ) : (
            <span className="inline-flex items-center rounded-md border border-brand-border bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand">
              Cá nhân
            </span>
          )}
          {!category.is_active && (
            <span className="inline-flex items-center rounded-md border border-border bg-surface-hover px-2 py-0.5 text-xs text-ink-muted">
              Đã ẩn
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? "Thu gọn" : "Danh mục con"}
          </Button>
          {!isSystem && (
            <>
              <Button variant="secondary" size="sm" onClick={() => onEdit(category)}>
                Sửa
              </Button>
              <Button
                variant="secondary"
                size="sm"
                loading={updateCatMutation.isPending}
                onClick={handleToggleActive}
              >
                {category.is_active ? "Ẩn" : "Hiện"}
              </Button>
            </>
          )}
        </div>
      </div>

      {expanded && (
        <div className="mt-3.5 border-t border-border pt-3">
          {isLoading ? (
            <Spinner label="Đang tải danh mục con..." />
          ) : (
            <div className="space-y-3">
              {subcategories.length === 0 ? (
                <p className="text-xs text-ink-muted">Chưa có danh mục con nào.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {subcategories.map((sub) => (
                    <span
                      key={sub.id}
                      className="rounded-md border border-border bg-surface-subtle px-2.5 py-1 text-xs text-ink-primary"
                    >
                      {sub.name}
                      {!sub.is_active && " (ẩn)"}
                    </span>
                  ))}
                </div>
              )}

              <FormError message={subError} />

              {isSystem ? (
                <p className="text-xs text-ink-secondary">
                  Danh mục hệ thống chỉ xem, không thể thêm danh mục con. Bạn có thể tạo
                  danh mục cá nhân ở trên để thêm danh mục con riêng.
                </p>
              ) : (
                <form onSubmit={handleAddSub} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={subName}
                    onChange={(e) => setSubName(e.target.value)}
                    placeholder="Tên danh mục con mới..."
                    className="h-8 flex-1 rounded-lg border border-border-strong bg-surface px-3 text-xs text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                  />
                  <Button
                    type="submit"
                    variant="secondary"
                    size="sm"
                    loading={createSubMutation.isPending}
                    disabled={!subName.trim()}
                  >
                    + Thêm mục con
                  </Button>
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function CategoriesTab() {
  const [kindFilter, setKindFilter] = useState("");
  const [includeInactive, setIncludeInactive] = useState(false);

  const [editing, setEditing] = useState(null);
  const [name, setName] = useState("");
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
    setKind(cat.kind);
    setIcon(cat.icon ?? "");
    setFormError("");
  }

  function resetForm() {
    setEditing(null);
    setName("");
    setKind("expense");
    setIcon("");
    setFormError("");
  }

  function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    const trimmed = name.trim();
    if (!trimmed) {
      setFormError("Vui lòng nhập tên danh mục");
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
        { name: trimmed, kind, icon: icon.trim() || null },
        {
          onSuccess: () => resetForm(),
          onError: (err) => setFormError(transactionErrorMessage(err)),
        }
      );
    }
  }

  return (
    <div className="space-y-4">
      {/* Form tạo / sửa danh mục */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-border bg-surface p-5"
      >
        <h3 className="mb-3.5 text-sm font-semibold text-ink-primary">
          {editing ? `Sửa danh mục: ${editing.name}` : "Tạo danh mục cá nhân mới"}
        </h3>
        <FormError message={formError} />
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <Input
              label="Tên danh mục *"
              placeholder="Ví dụ: Cafe, Thú cưng, Thưởng..."
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <Select
              id="cat-kind"
              label="Loại"
              containerClassName="mb-4"
              value={kind}
              disabled={Boolean(editing)}
              onChange={(e) => setKind(e.target.value)}
            >
              {TRANSACTION_KINDS.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Input
              label="Biểu tượng (emoji)"
              placeholder="☕"
              value={icon}
              onChange={(e) => setIcon(e.target.value)}
            />
          </div>
        </div>
        <div className="flex justify-end gap-2">
          {editing && (
            <Button variant="secondary" onClick={resetForm}>
              Hủy sửa
            </Button>
          )}
          <Button
            type="submit"
            loading={createMutation.isPending || updateMutation.isPending}
          >
            {editing ? "Lưu thay đổi" : "+ Thêm danh mục"}
          </Button>
        </div>
      </form>

      {/* Bộ lọc */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-3.5 py-2.5">
        <div className="flex items-center gap-1">
          {[
            { value: "", label: "Tất cả" },
            { value: "expense", label: "Chi tiêu" },
            { value: "income", label: "Thu nhập" },
          ].map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setKindFilter(item.value)}
              className={[
                "inline-flex h-7 cursor-pointer items-center rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                kindFilter === item.value
                  ? "bg-brand-soft text-brand"
                  : "text-ink-secondary hover:bg-surface-hover hover:text-ink-primary",
              ].join(" ")}
            >
              {item.label}
            </button>
          ))}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink-secondary select-none hover:text-ink-primary">
          <input
            type="checkbox"
            checked={includeInactive}
            onChange={(e) => setIncludeInactive(e.target.checked)}
            className="size-3.5 rounded border-border-strong accent-brand"
          />
          <span>Hiện danh mục đã ẩn</span>
        </label>
      </div>

      {isLoading && <Spinner label="Đang tải danh mục..." />}
      {isError && (
        <ErrorState message={transactionErrorMessage(error)} onRetry={() => refetch()} />
      )}
      {!isLoading && !isError && categories.length === 0 && (
        <EmptyState text="Không có danh mục nào." />
      )}
      {!isLoading && !isError && categories.length > 0 && (
        <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
          {categories.map((cat) => (
            <CategoryRow key={cat.id} category={cat} onEdit={startEdit} />
          ))}
        </div>
      )}
    </div>
  );
}

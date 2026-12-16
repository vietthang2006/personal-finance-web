import { useState } from "react";
import { Button, FormError, Input, Modal, Select } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";

const CODE_REGEX = /^[a-z0-9_]+$/;

export default function SystemCategoryFormModal({
  mode, // "create" | "edit"
  initialCategory = null,
  defaultKind = "expense",
  isPending,
  errorMessage,
  onSubmit,
  onClose,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const isEdit = mode === "edit";

  const [code, setCode] = useState(initialCategory?.code ?? "");
  const [name, setName] = useState(initialCategory?.name ?? "");
  const [kind, setKind] = useState(initialCategory?.kind ?? defaultKind);
  const [icon, setIcon] = useState(initialCategory?.icon ?? "");
  const [validationError, setValidationError] = useState(null);

  function handleSubmit(e) {
    e.preventDefault();
    setValidationError(null);

    const trimmedName = name.trim();
    const trimmedIcon = icon.trim();

    if (!trimmedName) {
      setValidationError(
        isEn ? "Category name is required." : "Tên danh mục không được để trống."
      );
      return;
    }

    if (!isEdit) {
      const normalizedCode = code.trim().toLowerCase();
      if (!normalizedCode || !CODE_REGEX.test(normalizedCode)) {
        setValidationError(
          isEn
            ? "Code must use lowercase letters, numbers, and underscores only (snake_case)."
            : "Mã danh mục phải theo dạng snake_case (chỉ gồm a-z, 0-9 và dấu _)."
        );
        return;
      }
      onSubmit({
        code: normalizedCode,
        name: trimmedName,
        kind,
        icon: trimmedIcon || null,
        is_active: true,
      });
      return;
    }

    // Edit mode: chỉ gửi các trường thực sự thay đổi; nếu xóa icon thì gửi rõ { icon: null }
    const patch = {};
    if (trimmedName !== (initialCategory?.name ?? "")) {
      patch.name = trimmedName;
    }
    const prevIcon = initialCategory?.icon ?? "";
    if (trimmedIcon !== prevIcon) {
      patch.icon = trimmedIcon === "" ? null : trimmedIcon;
    }

    if (Object.keys(patch).length === 0) {
      setValidationError(
        isEn ? "No changes detected." : "Bạn chưa thay đổi thông tin nào."
      );
      return;
    }

    onSubmit(patch);
  }

  return (
    <Modal
      title={
        isEdit
          ? isEn
            ? "Edit System Category"
            : "Chỉnh sửa danh mục hệ thống"
          : isEn
            ? "Create System Category"
            : "Tạo danh mục hệ thống"
      }
      titleId="admin-category-form-title"
      size="sm"
      disableClose={isPending}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {!isEdit && (
          <>
            <Input
              label={isEn ? "Code (snake_case)" : "Mã danh mục (snake_case)"}
              placeholder="e.g. food_dining"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              disabled={isPending}
              containerClassName="mb-0"
            />
            <Select
              label={isEn ? "Kind" : "Loại danh mục"}
              value={kind}
              onChange={(e) => setKind(e.target.value)}
              disabled={isPending}
            >
              <option value="expense">{isEn ? "Expense" : "Chi tiêu"}</option>
              <option value="income">{isEn ? "Income" : "Thu nhập"}</option>
            </Select>
          </>
        )}

        <Input
          label={isEn ? "Name" : "Tên danh mục"}
          placeholder={isEn ? "e.g. Food & Dining" : "VD: Ăn uống"}
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={isPending}
          containerClassName="mb-0"
        />

        <Input
          label={
            isEn
              ? "Icon (optional, leave empty to clear)"
              : "Biểu tượng / Icon (tùy chọn, để trống để xóa)"
          }
          placeholder={isEn ? "e.g. utensils or 🍜" : "VD: utensils hoặc 🍜"}
          maxLength={50}
          value={icon}
          onChange={(e) => setIcon(e.target.value)}
          disabled={isPending}
          containerClassName="mb-0"
        />

        <FormError message={validationError || errorMessage} />

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onClose}
            disabled={isPending}
          >
            {isEn ? "Cancel" : "Hủy"}
          </Button>
          <Button type="submit" variant="primary" size="sm" loading={isPending}>
            {isEdit
              ? isEn
                ? "Save changes"
                : "Lưu thay đổi"
              : isEn
                ? "Create category"
                : "Tạo danh mục"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

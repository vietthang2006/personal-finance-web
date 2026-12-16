import { useState } from "react";
import { Button, FormError, Input, Modal } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";

export default function SystemSubcategoryFormModal({
  mode, // "create" | "edit"
  categoryName,
  initialSubcategory = null,
  isPending,
  errorMessage,
  onSubmit,
  onClose,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const isEdit = mode === "edit";

  const [name, setName] = useState(initialSubcategory?.name ?? "");
  const [validationError, setValidationError] = useState(null);

  function handleSubmit(e) {
    e.preventDefault();
    setValidationError(null);

    const trimmed = name.trim();
    if (!trimmed) {
      setValidationError(
        isEn
          ? "Subcategory name is required."
          : "Tên danh mục con không được để trống."
      );
      return;
    }

    if (isEdit && trimmed === (initialSubcategory?.name ?? "")) {
      setValidationError(
        isEn ? "No changes detected." : "Bạn chưa thay đổi tên danh mục con."
      );
      return;
    }

    onSubmit(isEdit ? { name: trimmed } : { name: trimmed, is_active: true });
  }

  return (
    <Modal
      title={
        isEdit
          ? isEn
            ? "Edit Subcategory"
            : "Sửa danh mục con"
          : isEn
            ? "Add Subcategory"
            : "Thêm danh mục con"
      }
      subtitle={categoryName}
      titleId="admin-subcategory-form-title"
      size="sm"
      disableClose={isPending}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label={isEn ? "Subcategory name" : "Tên danh mục con"}
          placeholder={isEn ? "e.g. Coffee & Tea" : "VD: Cà phê & Trà sữa"}
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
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
                ? "Save"
                : "Lưu"
              : isEn
                ? "Add"
                : "Thêm"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  FormError,
  Input,
  Spinner,
} from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { transactionErrorMessage } from "../errorMessages";
import { useCreateTag, useDeleteTag, useTags, useUpdateTag } from "../hooks";

export default function TagsTab() {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState("#6C5CE7");
  const [formError, setFormError] = useState("");
  const [actionError, setActionError] = useState("");

  const { data: tags = [], isLoading, isError, error, refetch } = useTags();
  const createMutation = useCreateTag();
  const updateMutation = useUpdateTag();
  const deleteMutation = useDeleteTag();

  function startEdit(tag) {
    setEditing(tag);
    setName(tag.name);
    setColor(tag.color || "#6C5CE7");
    setFormError("");
  }

  function resetForm() {
    setEditing(null);
    setName("");
    setColor("#6C5CE7");
    setFormError("");
  }

  function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    const trimmed = name.trim();
    if (!trimmed) {
      setFormError(isEn ? "Please enter a tag name" : "Vui lòng nhập tên nhãn");
      return;
    }
    if (!/^#[0-9A-Fa-f]{6}$/.test(color)) {
      setFormError(
        isEn
          ? "Color code must be in #RRGGBB format"
          : "Mã màu phải theo định dạng #RRGGBB"
      );
      return;
    }

    if (editing) {
      updateMutation.mutate(
        { tagId: editing.id, data: { name: trimmed, color } },
        {
          onSuccess: () => resetForm(),
          onError: (err) => setFormError(transactionErrorMessage(err)),
        }
      );
    } else {
      createMutation.mutate(
        { name: trimmed, color },
        {
          onSuccess: () => resetForm(),
          onError: (err) => setFormError(transactionErrorMessage(err)),
        }
      );
    }
  }

  function handleDelete(tagId) {
    setActionError("");
    deleteMutation.mutate(tagId, {
      onError: (err) => setActionError(transactionErrorMessage(err)),
    });
  }

  return (
    <div className="space-y-5">
      <Card as="form" onSubmit={handleSubmit} tint="default" padding="md">
        <h3 className="mb-4 text-base font-semibold tracking-[-0.01em] text-ink-primary">
          {editing
            ? isEn
              ? `Edit tag: ${editing.name}`
              : `Sửa nhãn: ${editing.name}`
            : isEn
              ? "Create personal tag"
              : "Tạo nhãn cá nhân mới"}
        </h3>
        <FormError message={formError} />

        <div className="flex flex-wrap items-end gap-4">
          <div className="min-w-52 flex-1">
            <Input
              label={isEn ? "Tag name *" : "Tên nhãn *"}
              placeholder={
                isEn
                  ? "e.g. Work, Family, Urgent…"
                  : "Ví dụ: Công tác, Gia đình, Khẩn cấp…"
              }
              className="bg-shell"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="mb-4 flex flex-col gap-1.5">
            <label
              htmlFor="tag-color"
              className="text-[13px] font-medium text-ink-primary"
            >
              {isEn ? "Color" : "Màu sắc"}
            </label>
            <div className="flex h-11 items-center gap-2.5 rounded-[14px] border border-border-strong/70 bg-shell px-3">
              <input
                id="tag-color"
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="size-6 cursor-pointer rounded-full border-0 bg-transparent p-0"
              />
              <span className="font-mono text-xs text-ink-secondary">{color}</span>
            </div>
          </div>

          <div className="mb-4 flex gap-2">
            {editing && (
              <Button variant="secondary" onClick={resetForm}>
                {isEn ? "Cancel" : "Hủy"}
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
                    ? "Save tag"
                    : "Lưu nhãn"
                  : isEn
                    ? "Add tag"
                    : "Thêm nhãn"}
              </span>
            </Button>
          </div>
        </div>
      </Card>

      <FormError message={actionError} />

      {isLoading && (
        <Spinner label={isEn ? "Loading tags…" : "Đang tải danh sách nhãn…"} />
      )}
      {isError && (
        <ErrorState message={transactionErrorMessage(error)} onRetry={() => refetch()} />
      )}
      {!isLoading && !isError && tags.length === 0 && (
        <EmptyState text={isEn ? "You haven't created any tags yet." : "Bạn chưa tạo nhãn nào."} />
      )}
      {!isLoading && !isError && tags.length > 0 && (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {tags.map((tag) => (
            <Card
              key={tag.id}
              tint="default"
              padding="sm"
              className="flex items-center justify-between gap-3"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="size-4 shrink-0 rounded-full shadow-2xs"
                  style={{ backgroundColor: tag.color }}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink-primary">
                    {tag.name}
                  </p>
                  <p className="font-mono text-xs text-ink-muted">{tag.color}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => startEdit(tag)}
                  aria-label={`Sửa nhãn ${tag.name}`}
                >
                  <Pencil className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                </Button>
                <Button
                  variant="danger-subtle"
                  size="sm"
                  loading={deleteMutation.isPending}
                  onClick={() => handleDelete(tag.id)}
                  aria-label={`Xóa nhãn ${tag.name}`}
                >
                  <Trash2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

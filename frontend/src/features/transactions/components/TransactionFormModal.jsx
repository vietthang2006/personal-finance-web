import { useMemo, useState } from "react";
import { Lock } from "lucide-react";
import { Button, FormError, Input, Modal, Select } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatMoney } from "@/shared/lib/formatMoney";
import { todayISODate, TRANSACTION_KINDS } from "../constants";
import { transactionErrorMessage } from "../errorMessages";
import {
  useCategories,
  useCreateTransaction,
  useSubcategories,
  useTags,
  useTransactionTags,
  useUpdateTransaction,
} from "../hooks";

function buildInitialForm(tx, accounts) {
  if (tx) {
    return {
      account_id: tx.account_id ?? "",
      kind: tx.kind ?? "expense",
      category_id: tx.category_id ? String(tx.category_id) : "",
      subcategory_id: tx.subcategory_id ? String(tx.subcategory_id) : "",
      amount: String(tx.amount ?? ""),
      transaction_date: tx.transaction_date ?? todayISODate(),
      merchant: tx.merchant ?? "",
      description: tx.description ?? "",
    };
  }
  const firstActive = accounts.find((a) => !a.is_archived);
  return {
    account_id: firstActive?.id ?? "",
    kind: "expense",
    category_id: "",
    subcategory_id: "",
    amount: "",
    transaction_date: todayISODate(),
    merchant: "",
    description: "",
  };
}

export default function TransactionFormModal({
  transaction = null,
  accounts = [],
  onClose,
}) {
  const isEdit = Boolean(transaction);
  const isLockedSource =
    isEdit && (transaction.source === "goal" || transaction.source === "loan");

  const [form, setForm] = useState(() => buildInitialForm(transaction, accounts));
  const [editedTagIds, setEditedTagIds] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");

  const { data: categories = [] } = useCategories({ kind: form.kind });
  const { data: subcategories = [] } = useSubcategories(
    form.category_id ? Number(form.category_id) : null
  );
  const { data: tags = [] } = useTags();
  const { data: existingTxTags = [] } = useTransactionTags(
    transaction?.id,
    isEdit
  );

  const selectedTagIds = useMemo(() => {
    if (editedTagIds !== null) return editedTagIds;
    if (isEdit) return existingTxTags.map((t) => t.id);
    return [];
  }, [editedTagIds, isEdit, existingTxTags]);

  const createMutation = useCreateTransaction();
  const updateMutation = useUpdateTransaction();
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  const activeAccounts = useMemo(
    () => accounts.filter((a) => !a.is_archived || a.id === form.account_id),
    [accounts, form.account_id]
  );

  function onChange(e) {
    const { name, value } = e.target;
    setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    setServerError("");

    if (name === "kind") {
      setForm((prev) => ({
        ...prev,
        kind: value,
        category_id: "",
        subcategory_id: "",
      }));
      return;
    }
    if (name === "category_id") {
      setForm((prev) => ({
        ...prev,
        category_id: value,
        subcategory_id: "",
      }));
      return;
    }
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function toggleTag(tagId) {
    const current = selectedTagIds;
    const exists = current.includes(tagId);
    if (exists) {
      setEditedTagIds(current.filter((id) => id !== tagId));
      return;
    }
    if (current.length >= 10) return;
    setEditedTagIds([...current, tagId]);
  }

  function validate() {
    const errs = {};
    if (!form.account_id) {
      errs.account_id = isEn ? "Please select a wallet" : "Vui lòng chọn ví";
    }
    const amt = Number(form.amount);
    if (!form.amount || Number.isNaN(amt) || amt <= 0) {
      errs.amount = isEn
        ? "Amount must be greater than 0"
        : "Số tiền phải lớn hơn 0";
    }
    if (!form.transaction_date) {
      errs.transaction_date = isEn
        ? "Please select a transaction date"
        : "Vui lòng chọn ngày giao dịch";
    } else if (form.transaction_date > todayISODate()) {
      errs.transaction_date = isEn
        ? "Transaction date cannot be in the future"
        : "Ngày giao dịch không được ở tương lai";
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function handleSubmit(e) {
    e.preventDefault();
    setServerError("");
    if (!validate()) return;

    const handleError = (err) => {
      if (err.details && typeof err.details === "object") {
        setFieldErrors((prev) => ({ ...prev, ...err.details }));
      }
      setServerError(transactionErrorMessage(err));
    };

    if (!isEdit) {
      const payload = {
        account_id: form.account_id,
        kind: form.kind,
        category_id: form.category_id ? Number(form.category_id) : null,
        subcategory_id: form.subcategory_id ? Number(form.subcategory_id) : null,
        amount: String(form.amount).trim(),
        transaction_date: form.transaction_date,
        merchant: form.merchant.trim() || null,
        description: form.description.trim() || null,
        tag_ids: selectedTagIds,
      };
      createMutation.mutate(payload, {
        onSuccess: () => onClose(),
        onError: handleError,
      });
      return;
    }

    const updatePayload = {};
    if (!isLockedSource) {
      if (form.account_id !== transaction.account_id) {
        updatePayload.account_id = form.account_id;
      }
      if (form.kind !== transaction.kind) {
        updatePayload.kind = form.kind;
      }
      if (Number(form.amount) !== Number(transaction.amount)) {
        updatePayload.amount = String(form.amount).trim();
      }
    }

    const nextCat = form.category_id ? Number(form.category_id) : null;
    if (nextCat !== (transaction.category_id ?? null)) {
      updatePayload.category_id = nextCat;
    }
    const nextSub = form.subcategory_id ? Number(form.subcategory_id) : null;
    if (nextSub !== (transaction.subcategory_id ?? null)) {
      updatePayload.subcategory_id = nextSub;
    }
    if (form.transaction_date !== transaction.transaction_date) {
      updatePayload.transaction_date = form.transaction_date;
    }
    const nextMerchant = form.merchant.trim() || null;
    if (nextMerchant !== (transaction.merchant ?? null)) {
      updatePayload.merchant = nextMerchant;
    }
    const nextDesc = form.description.trim() || null;
    if (nextDesc !== (transaction.description ?? null)) {
      updatePayload.description = nextDesc;
    }
    if (editedTagIds !== null) {
      updatePayload.tag_ids = editedTagIds;
    }

    if (Object.keys(updatePayload).length === 0) {
      onClose();
      return;
    }

    updateMutation.mutate(
      { id: transaction.id, data: updatePayload },
      { onSuccess: () => onClose(), onError: handleError }
    );
  }

  const { lang } = useI18n();
  const isEn = lang === "en";

  return (
    <Modal
      title={
        isEdit
          ? isEn
            ? "Edit transaction"
            : "Chỉnh sửa giao dịch"
          : isEn
            ? "Add new transaction"
            : "Thêm giao dịch mới"
      }
      titleId="tx-form-title"
      size="md"
      onClose={onClose}
      disableClose={isSubmitting}
    >
      {isLockedSource && (
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl bg-warning-bg px-4 py-3 text-xs text-warning">
          <Lock className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <p className="leading-relaxed">
            {isEn ? (
              <>
                This transaction is linked to <strong>{transaction.source}</strong>. Only
                category, date, merchant, note, or tags can be edited.
              </>
            ) : (
              <>
                Giao dịch thuộc nguồn <strong>{transaction.source}</strong> nên chỉ được phép
                chỉnh sửa danh mục, ngày, nhà cung cấp, mô tả hoặc nhãn.
              </>
            )}
          </p>
        </div>
      )}

      <FormError message={serverError} />

      <form onSubmit={handleSubmit} noValidate>
        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            id="tx-kind"
            name="kind"
            label={isEn ? "Transaction type *" : "Loại giao dịch *"}
            value={form.kind}
            onChange={onChange}
            disabled={isLockedSource}
          >
            {TRANSACTION_KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {isEn ? (k.value === "expense" ? "Expense" : "Income") : k.label}
              </option>
            ))}
          </Select>

          <Select
            id="tx-account"
            name="account_id"
            label={isEn ? "Wallet / Account *" : "Ví / Tài khoản *"}
            value={form.account_id}
            onChange={onChange}
            disabled={isLockedSource}
            error={fieldErrors.account_id}
          >
            <option value="">{isEn ? "-- Select wallet --" : "-- Chọn ví --"}</option>
            {activeAccounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name} ({formatMoney(acc.current_balance, acc.currency_code)})
              </option>
            ))}
          </Select>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label={isEn ? "Amount *" : "Số tiền *"}
            name="amount"
            type="number"
            min="0.01"
            step="any"
            value={form.amount}
            onChange={onChange}
            disabled={isLockedSource}
            error={fieldErrors.amount}
          />
          <Input
            label={isEn ? "Transaction date *" : "Ngày giao dịch *"}
            name="transaction_date"
            type="date"
            max={todayISODate()}
            value={form.transaction_date}
            onChange={onChange}
            error={fieldErrors.transaction_date}
          />
        </div>

        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            id="tx-category"
            name="category_id"
            label={isEn ? "Category" : "Danh mục"}
            value={form.category_id}
            onChange={onChange}
          >
            <option value="">{isEn ? "-- None --" : "-- Không chọn --"}</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.icon ? `${cat.icon} ` : ""}
                {cat.name}
              </option>
            ))}
          </Select>

          <Select
            id="tx-subcategory"
            name="subcategory_id"
            label={isEn ? "Subcategory" : "Danh mục con"}
            value={form.subcategory_id}
            onChange={onChange}
            disabled={!form.category_id}
          >
            <option value="">{isEn ? "-- None --" : "-- Không chọn --"}</option>
            {subcategories.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.name}
              </option>
            ))}
          </Select>
        </div>

        <Input
          label={isEn ? "Merchant / Store (optional)" : "Đối tác / Cửa hàng (tùy chọn)"}
          name="merchant"
          placeholder={
            isEn
              ? "e.g. Grab, Coffee shop, Supermarket…"
              : "Ví dụ: Grab, Highlands, Siêu thị…"
          }
          value={form.merchant}
          onChange={onChange}
        />

        <div className="mb-4 flex flex-col gap-1.5">
          <label htmlFor="tx-desc" className="text-[13px] font-medium text-ink-primary">
            {isEn ? "Note (optional)" : "Ghi chú (tùy chọn)"}
          </label>
          <textarea
            id="tx-desc"
            name="description"
            rows={2}
            value={form.description}
            onChange={onChange}
            placeholder={
              isEn ? "Detailed transaction note…" : "Nội dung chi tiết giao dịch…"
            }
            className="rounded-[14px] border border-border-strong/70 bg-surface px-3.5 py-2.5 text-sm text-ink-primary transition-[background-color,border-color,box-shadow] duration-200 placeholder:text-ink-muted hover:border-brand-200 focus:bg-shell focus:border-brand-600 focus:outline-none focus:ring-3 focus:ring-brand-600/15"
          />
        </div>

        {tags.length > 0 && (
          <div className="mb-4">
            <p className="mb-2 text-[13px] font-medium text-ink-primary">
              {isEn ? "Tags" : "Nhãn"} ({selectedTagIds.length}/10)
            </p>
            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => {
                const active = selectedTagIds.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleTag(tag.id)}
                    className={[
                      "inline-flex cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600",
                      active
                        ? "bg-brand-600 text-white shadow-xs"
                        : "bg-surface text-ink-secondary hover:bg-brand-50 hover:text-ink-primary",
                    ].join(" ")}
                  >
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: tag.color }}
                      aria-hidden="true"
                    />
                    <span>{tag.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-6 flex justify-end gap-2.5 border-t border-border-soft pt-4">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            {isEn ? "Cancel" : "Hủy"}
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {isEdit
              ? isEn
                ? "Save changes"
                : "Lưu thay đổi"
              : isEn
                ? "Create transaction"
                : "Tạo giao dịch"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

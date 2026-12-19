import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Lock } from "lucide-react";
import { Button, FormError, Input, Modal, MoneyInput, Select } from "@/shared/components";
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
  const [showDetails, setShowDetails] = useState(() =>
    Boolean(transaction?.merchant || transaction?.description)
  );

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
        <div className="mb-4 flex items-start gap-2.5 rounded-[10px] border border-warning-border border-l-4 border-l-warning bg-warning-bg px-4 py-3 text-xs text-warning">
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
        {/* Row 1: Amount & Category right at the top */}
        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <MoneyInput
            label={isEn ? "Amount *" : "Số tiền *"}
            name="amount"
            currency={
              activeAccounts.find((a) => String(a.id) === String(form.account_id))
                ?.currency_code ?? "VND"
            }
            containerClassName="mb-0"
            value={form.amount}
            onChange={onChange}
            disabled={isLockedSource}
            error={fieldErrors.amount}
          />
          <Select
            id="tx-category"
            name="category_id"
            label={isEn ? "Category" : "Danh mục"}
            value={form.category_id}
            onChange={onChange}
          >
            <option value="">{isEn ? "Select category" : "Chọn danh mục"}</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </Select>
        </div>

        {/* Row 2: Type & Wallet */}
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
            label={isEn ? "Wallet / Account *" : "Ví & thẻ *"}
            value={form.account_id}
            onChange={onChange}
            disabled={isLockedSource}
            error={fieldErrors.account_id}
          >
            <option value="">{isEn ? "Select wallet" : "Chọn ví"}</option>
            {activeAccounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name} ({formatMoney(acc.current_balance, acc.currency_code)})
              </option>
            ))}
          </Select>
        </div>

        {/* Row 3: Date & Subcategory */}
        <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label={isEn ? "Transaction date *" : "Ngày giao dịch *"}
            name="transaction_date"
            type="date"
            max={todayISODate()}
            containerClassName="mb-0"
            value={form.transaction_date}
            onChange={onChange}
            error={fieldErrors.transaction_date}
          />
          <Select
            id="tx-subcategory"
            name="subcategory_id"
            label={isEn ? "Subcategory" : "Danh mục con"}
            value={form.subcategory_id}
            onChange={onChange}
            disabled={!form.category_id}
          >
            <option value="">{isEn ? "None" : "Không chọn"}</option>
            {subcategories.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.name}
              </option>
            ))}
          </Select>
        </div>

        {/* Collapsible optional details (Merchant, Note, Tags) so modal stays compact */}
        <div className="mb-4 border-t border-border-soft pt-3">
          <button
            type="button"
            onClick={() => setShowDetails((v) => !v)}
            aria-expanded={showDetails}
            className="inline-flex cursor-pointer items-center gap-1.5 text-[13px] font-semibold text-ink-secondary transition-colors hover:text-ink-primary"
          >
            {showDetails ? (
              <ChevronDown className="size-4" aria-hidden="true" />
            ) : (
              <ChevronRight className="size-4" aria-hidden="true" />
            )}
            <span>
              {isEn
                ? "Add details (merchant, note, tags)"
                : "Thêm chi tiết (đối tác, ghi chú, nhãn)"}
            </span>
          </button>

          {showDetails && (
            <div className="mt-3 space-y-4">
              <Input
                label={isEn ? "Merchant / Store" : "Đối tác / Cửa hàng"}
                name="merchant"
                containerClassName="mb-0"
                placeholder={
                  isEn
                    ? "e.g. Grab, Coffee shop, Supermarket…"
                    : "Ví dụ: Grab, Highlands, Siêu thị…"
                }
                value={form.merchant}
                onChange={onChange}
              />

              <div className="flex flex-col gap-1.5">
                <label htmlFor="tx-desc" className="text-[13px] font-medium text-ink-primary">
                  {isEn ? "Note" : "Ghi chú"}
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
                  className="rounded-[12px] border border-border bg-surface-2 px-3.5 py-2.5 text-sm text-ink-primary transition-colors placeholder:text-ink-muted hover:border-border-strong focus:border-border-focus focus:bg-surface-1 focus:outline-none focus:ring-2 focus:ring-brand/20"
                />
              </div>

              {tags.length > 0 && (
                <div>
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
                            "inline-flex cursor-pointer items-center gap-2 rounded-[8px] border px-3 py-1.5 text-xs font-semibold transition-colors",
                            active
                              ? "border-brand-border bg-brand-soft text-brand"
                              : "border-border bg-surface-2 text-ink-secondary hover:border-border-strong hover:text-ink-primary",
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
            </div>
          )}
        </div>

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

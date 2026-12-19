import { Calendar, Lock, Paperclip, Pencil, Tag, Trash2, Wallet } from "lucide-react";
import { Badge, Button, Drawer, Money } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { translateCategoryName } from "@/shared/lib/categoryLabels";
import { formatDate, formatDateTime } from "@/shared/lib/formatDate";

function getSourceLabel(source, isEn) {
  const map = {
    manual: isEn ? "Manual entry" : "Nhập thủ công",
    import: isEn ? "Bank statement import" : "Nhập từ sao kê",
    goal: isEn ? "Savings Goal contribution" : "Trích quỹ Mục tiêu",
    loan: isEn ? "Loan transaction" : "Giao dịch Vay & Cho vay",
    loan_principal: isEn ? "Loan principal" : "Gốc vay / cho vay",
    loan_interest: isEn ? "Loan interest" : "Lãi vay / cho vay",
    investment_capital: isEn ? "Investment capital" : "Vốn đầu tư",
    investment_yield: isEn ? "Investment return" : "Lợi nhuận đầu tư",
  };
  return map[source] ?? (isEn ? "Manual entry" : "Nhập thủ công");
}

export default function TransactionDetailDrawer({
  transaction,
  account,
  category,
  onClose,
  onEdit,
  onOpenAttachments,
  onDelete,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";

  if (!transaction) return null;

  const isExpense = transaction.kind === "expense";
  const isLocked = transaction.source === "goal" || transaction.source === "loan";
  const currency = account?.currency_code ?? "VND";
  const catLabel = category?.name
    ? translateCategoryName(category.name, category.code, lang)
    : isExpense
      ? isEn
        ? "Expense"
        : "Chi tiêu"
      : isEn
        ? "Income"
        : "Thu nhập";

  const title =
    transaction.merchant?.trim() ||
    transaction.description?.trim() ||
    catLabel;

  const signedValue = isExpense
    ? -Math.abs(Number(transaction.amount))
    : Math.abs(Number(transaction.amount));

  return (
    <Drawer
      open={Boolean(transaction)}
      side="right"
      title={title}
      subtitle={formatDate(transaction.transaction_date)}
      onClose={onClose}
    >
      <div className="space-y-5">
        {/* Amount Summary Card */}
        <div className="rounded-[14px] border border-border bg-surface-2 p-5 text-center">
          <div className="flex items-center justify-center gap-2">
            <Badge variant={isExpense ? "expense" : "income"} size="sm">
              {isExpense
                ? isEn
                  ? "Expense"
                  : "Chi tiêu"
                : isEn
                  ? "Income"
                  : "Thu nhập"}
            </Badge>
            <Badge variant="neutral" size="sm">
              {getSourceLabel(transaction.source, isEn)}
            </Badge>
          </div>
          <div className="mt-3">
            <Money
              value={signedValue}
              currency={currency}
              showSign
              signedColor
              className="text-3xl font-bold tracking-[-0.02em]"
            />
          </div>
        </div>

        {isLocked && (
          <div className="flex items-start gap-2.5 rounded-[12px] border border-brand-border bg-brand-soft px-4 py-3 text-xs text-brand-700">
            <Lock className="mt-0.5 size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>
              {transaction.source === "goal"
                ? isEn
                  ? "This transaction is linked to a Savings Goal. Manage or cancel it from the Goals page to keep your ledger accurate."
                  : "Giao dịch này gắn với Mục tiêu tiết kiệm. Hãy quản lý hoặc hủy tại trang Mục tiêu để bảo toàn sổ cái."
                : isEn
                  ? "This transaction is linked to a Loan and cannot be deleted directly here."
                  : "Giao dịch này liên kết với Khoản vay và không thể xóa trực tiếp tại đây."}
            </span>
          </div>
        )}

        {/* Structured Details */}
        <dl className="divide-y divide-border-soft rounded-[14px] border border-border bg-surface-1 text-sm">
          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <dt className="inline-flex items-center gap-2 text-xs font-medium text-ink-muted">
              <Tag className="size-3.5" aria-hidden="true" />
              <span>{isEn ? "Category" : "Danh mục"}</span>
            </dt>
            <dd className="font-semibold text-ink-primary">{catLabel}</dd>
          </div>

          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <dt className="inline-flex items-center gap-2 text-xs font-medium text-ink-muted">
              <Wallet className="size-3.5" aria-hidden="true" />
              <span>{isEn ? "Wallet" : "Ví / Tài khoản"}</span>
            </dt>
            <dd className="font-medium text-ink-primary">
              {account?.name ?? transaction.account_id}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-4 px-4 py-3">
            <dt className="inline-flex items-center gap-2 text-xs font-medium text-ink-muted">
              <Calendar className="size-3.5" aria-hidden="true" />
              <span>{isEn ? "Date" : "Ngày giao dịch"}</span>
            </dt>
            <dd className="font-medium text-ink-primary tabular-nums">
              {formatDate(transaction.transaction_date)}
            </dd>
          </div>

          {transaction.merchant?.trim() && (
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <dt className="text-xs font-medium text-ink-muted">
                {isEn ? "Merchant" : "Đơn vị / Đối tác"}
              </dt>
              <dd className="font-medium text-ink-primary">{transaction.merchant}</dd>
            </div>
          )}

          {transaction.description?.trim() && (
            <div className="px-4 py-3">
              <dt className="text-xs font-medium text-ink-muted">
                {isEn ? "Notes" : "Ghi chú"}
              </dt>
              <dd className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed text-ink-secondary">
                {transaction.description}
              </dd>
            </div>
          )}

          {transaction.created_at && (
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <dt className="text-xs font-medium text-ink-muted">
                {isEn ? "Recorded at" : "Tạo lúc"}
              </dt>
              <dd className="text-xs text-ink-muted tabular-nums">
                {formatDateTime(transaction.created_at)}
              </dd>
            </div>
          )}
        </dl>

        {/* Actions */}
        <div className="flex flex-col gap-2.5 border-t border-border-soft pt-4">
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              variant="secondary"
              onClick={() => {
                onClose();
                onOpenAttachments?.(transaction);
              }}
            >
              <Paperclip className="size-4" strokeWidth={1.85} aria-hidden="true" />
              <span>{isEn ? "Receipts & tags" : "Hóa đơn & nhãn"}</span>
            </Button>

            <Button
              variant="primary"
              onClick={() => {
                onClose();
                onEdit?.(transaction);
              }}
            >
              <Pencil className="size-4" strokeWidth={1.85} aria-hidden="true" />
              <span>{isEn ? "Edit" : "Chỉnh sửa"}</span>
            </Button>
          </div>

          {!isLocked && onDelete && (
            <Button
              variant="danger-subtle"
              block
              onClick={() => {
                onClose();
                onDelete(transaction);
              }}
            >
              <Trash2 className="size-4" strokeWidth={1.85} aria-hidden="true" />
              <span>{isEn ? "Delete transaction" : "Xóa giao dịch"}</span>
            </Button>
          )}
        </div>
      </div>
    </Drawer>
  );
}

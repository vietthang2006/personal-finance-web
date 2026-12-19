import { useState } from "react";
import { useAccounts } from "@/features/accounts";
import { todayISODate } from "@/features/transactions";
import {
  Button,
  FormError,
  Input,
  Modal,
  MoneyInput,
  Select,
} from "@/shared/components";
import { formatMoney } from "@/shared/lib/formatMoney";
import { useI18n } from "@/shared/i18n/i18nContext";
import { useRecordLoanPayment } from "../hooks";

export default function LoanPaymentModal({ loan, onClose }) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const { data: accountsData } = useAccounts({ includeArchived: false });
  const eligibleAccounts = (accountsData?.accounts ?? []).filter(
    (a) => !a.is_archived && a.currency_code === loan.currency_code
  );

  const mutation = useRecordLoanPayment();
  const [accountId, setAccountId] = useState(eligibleAccounts[0]?.id ?? "");
  const [principalAmount, setPrincipalAmount] = useState(String(loan.outstanding_balance ?? "0"));
  const [interestAmount, setInterestAmount] = useState("0");
  const [paymentDate, setPaymentDate] = useState(todayISODate());
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const isBorrowing = loan.direction === "borrowing";

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!accountId) {
      setError(`Vui lòng chọn ví ${loan.currency_code} để thanh toán.`);
      return;
    }
    const pNum = Number(principalAmount || 0);
    const iNum = Number(interestAmount || 0);
    if (pNum + iNum <= 0) {
      setError("Tổng tiền gốc + lãi phải lớn hơn 0.");
      return;
    }

    try {
      await mutation.mutateAsync({
        id: loan.id,
        data: {
          settlement_account_id: accountId,
          principal_amount: String(principalAmount || "0"),
          interest_amount: String(interestAmount || "0"),
          payment_date: paymentDate || undefined,
          note: note.trim() || null,
        },
      });
      onClose();
    } catch (err) {
      setError(err?.message || "Không thể ghi nhận thanh toán.");
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={
        isBorrowing
          ? isEn ? `Repay loan: ${loan.name}` : `Trả nợ: ${loan.name}`
          : isEn ? `Collect lending: ${loan.name}` : `Thu nợ: ${loan.name}`
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormError message={error} />

        <div className="rounded-[12px] border border-border-soft bg-surface-2 px-4 py-3 text-xs">
          <div className="flex justify-between">
            <span className="text-ink-muted">
              {isEn ? "Outstanding principal:" : "Dư nợ gốc đang treo:"}
            </span>
            <strong className="font-technical text-ink-primary">
              {formatMoney(loan.outstanding_balance, loan.currency_code)}
            </strong>
          </div>
          <p className="mt-1 text-[11px] text-ink-muted">
            {isEn
              ? "Principal is excluded from Income/Expenses so budgets stay accurate. Only interest hits financial cash flow."
              : "Tiền gốc được tách khỏi Thu–Chi để không làm lệch Ngân sách. Chỉ phần tiền lãi được hạch toán vào Thu/Chi tài chính."}
          </p>
        </div>

        <Select
          label={
            isBorrowing
              ? isEn ? "Pay from wallet" : "Ví trích tiền trả nợ"
              : isEn ? "Receive into wallet" : "Ví nhận tiền thu nợ"
          }
          value={accountId}
          onChange={(e) => setAccountId(e.target.value)}
        >
          <option value="">
            {isEn ? `-- Select wallet (${loan.currency_code}) --` : `-- Chọn ví (${loan.currency_code}) --`}
          </option>
          {eligibleAccounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} — {formatMoney(a.current_balance, a.currency_code)}
            </option>
          ))}
        </Select>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <MoneyInput
              label={isEn ? "Principal" : "Tiền gốc"}
              value={principalAmount}
              onChange={(e) => setPrincipalAmount(e.target.value)}
              currency={loan.currency_code}
            />
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              <button
                type="button"
                onClick={() => setPrincipalAmount(String(loan.outstanding_balance))}
                className="cursor-pointer text-[11px] font-semibold text-brand hover:underline"
              >
                {isEn ? "Fill full remaining" : "Điền toàn bộ gốc còn lại"}
              </button>
              {Number(loan.monthly_installment_principal) > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setPrincipalAmount(String(loan.monthly_installment_principal))
                  }
                  className="cursor-pointer text-[11px] font-semibold text-brand hover:underline"
                >
                  {isEn
                    ? `Fill 1 installment (${formatMoney(loan.monthly_installment_principal, loan.currency_code)})`
                    : `Điền 1 kỳ trả góp (${formatMoney(loan.monthly_installment_principal, loan.currency_code)})`}
                </button>
              )}
            </div>
          </div>
          <MoneyInput
            label={
              isBorrowing
                ? isEn
                  ? "Interest / Fee / Extra"
                  : "Tiền lãi / Phí / Tặng thêm"
                : isEn
                  ? "Interest / Bonus received"
                  : "Tiền lãi / Tặng thêm thu được"
            }
            value={interestAmount}
            onChange={(e) => setInterestAmount(e.target.value)}
            currency={loan.currency_code}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label={isEn ? "Payment date" : "Ngày thanh toán"}
            type="date"
            value={paymentDate}
            onChange={(e) => setPaymentDate(e.target.value)}
            containerClassName=""
          />
          <Input
            label={isEn ? "Note" : "Ghi chú"}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={isEn ? "e.g. December installment" : "VD: Trả kỳ tháng 12"}
            containerClassName=""
          />
        </div>

        <div className="flex justify-end gap-2 border-t border-border-soft pt-3">
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            {isEn ? "Cancel" : "Hủy"}
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            {isBorrowing
              ? isEn ? "Confirm repayment" : "Xác nhận trả nợ"
              : isEn ? "Confirm collection" : "Xác nhận thu nợ"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

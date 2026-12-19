import { useState } from "react";
import { useAccounts } from "@/features/accounts";
import {
  Button,
  FormError,
  Input,
  Modal,
  MoneyInput,
  SegmentedControl,
  Select,
} from "@/shared/components";
import { todayISODate } from "@/features/transactions";
import { useI18n } from "@/shared/i18n/i18nContext";
import { useCreateLoan, useUpdateLoan } from "../hooks";

export default function LoanFormModal({ loan = null, defaultDirection = "borrowing", onClose }) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const isEdit = Boolean(loan);
  const { data: accountsData } = useAccounts({ includeArchived: false });
  const accounts = (accountsData?.accounts ?? []).filter((a) => !a.is_archived);
  const defaultCurrency = accountsData?.default_currency || "VND";

  const createMutation = useCreateLoan();
  const updateMutation = useUpdateLoan();

  const [form, setForm] = useState(() =>
    loan
      ? {
          direction: loan.direction,
          name: loan.name ?? "",
          counterparty_name: loan.counterparty_name ?? "",
          counterparty_type: loan.counterparty_type ?? "person",
          principal: String(loan.principal ?? ""),
          outstanding_balance: String(loan.outstanding_balance ?? ""),
          currency_code: loan.currency_code ?? defaultCurrency,
          disburse_via_account: false,
          account_id: loan.account_id ?? "",
          interest_rate: String(loan.interest_rate ?? "0"),
          interest_type: loan.interest_type ?? "none",
          term_months: loan.term_months != null ? String(loan.term_months) : "",
          start_date: loan.start_date ?? todayISODate(),
          due_date: loan.due_date ?? "",
          note: loan.note ?? "",
        }
      : {
          direction: defaultDirection,
          name: "",
          counterparty_name: "",
          counterparty_type: "person",
          principal: "",
          outstanding_balance: "",
          currency_code: defaultCurrency,
          disburse_via_account: false,
          account_id: accounts[0]?.id ?? "",
          interest_rate: "0",
          interest_type: "none",
          term_months: "",
          start_date: todayISODate(),
          due_date: "",
          note: "",
        }
  );
  const [error, setError] = useState("");

  const isPending = createMutation.isPending || updateMutation.isPending;

  function onChange(e) {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!form.name.trim() || !form.counterparty_name.trim()) {
      setError("Vui lòng nhập tên khoản vay và tên đối tác.");
      return;
    }

    try {
      if (isEdit) {
        await updateMutation.mutateAsync({
          id: loan.id,
          data: {
            name: form.name.trim(),
            counterparty_name: form.counterparty_name.trim(),
            counterparty_type: form.counterparty_type,
            interest_rate: form.interest_rate !== "" ? form.interest_rate : "0",
            interest_type: Number(form.interest_rate) > 0 ? (form.interest_type === "none" ? "reducing_balance" : form.interest_type) : "none",
            term_months: form.term_months ? Number(form.term_months) : null,
            due_date: form.due_date || null,
            note: form.note.trim() || null,
          },
        });
      } else {
        const principalNum = Number(form.principal);
        if (!principalNum || principalNum <= 0) {
          setError("Số tiền gốc phải lớn hơn 0.");
          return;
        }
        if (form.disburse_via_account && !form.account_id) {
          setError("Vui lòng chọn ví giải ngân.");
          return;
        }
        const selectedAcc = accounts.find((a) => a.id === form.account_id);
        await createMutation.mutateAsync({
          direction: form.direction,
          name: form.name.trim(),
          counterparty_name: form.counterparty_name.trim(),
          counterparty_type: form.counterparty_type,
          principal: String(form.principal),
          outstanding_balance:
            !form.disburse_via_account && form.outstanding_balance !== ""
              ? String(form.outstanding_balance)
              : null,
          currency_code:
            form.disburse_via_account && selectedAcc
              ? selectedAcc.currency_code
              : form.currency_code,
          disburse_via_account: form.disburse_via_account,
          account_id: form.disburse_via_account ? form.account_id : null,
          interest_rate: form.interest_rate !== "" ? form.interest_rate : "0",
          interest_type:
            Number(form.interest_rate) > 0
              ? form.interest_type === "none"
                ? "reducing_balance"
                : form.interest_type
              : "none",
          term_months: form.term_months ? Number(form.term_months) : null,
          start_date: form.start_date,
          due_date: form.due_date || null,
          note: form.note.trim() || null,
        });
      }
      onClose();
    } catch (err) {
      setError(err?.message || "Không thể lưu khoản vay/cho vay.");
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={
        isEdit
          ? isEn
            ? "Edit loan / lending"
            : "Chỉnh sửa khoản vay / cho vay"
          : isEn
            ? "New loan or lending record"
            : "Tạo khoản vay hoặc cho vay mới"
      }
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormError message={error} />

        {!isEdit && (
          <SegmentedControl
            ariaLabel={isEn ? "Loan direction" : "Chiều khoản vay"}
            value={form.direction}
            onChange={(val) => setForm((prev) => ({ ...prev, direction: val }))}
            options={[
              { value: "borrowing", label: isEn ? "Borrowing (I owe)" : "Đi vay (Mình nợ)" },
              { value: "lending", label: isEn ? "Lending (Owed to me)" : "Cho vay (Người khác nợ)" },
            ]}
          />
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label={isEn ? "Loan name" : "Tên khoản vay"}
            name="name"
            value={form.name}
            onChange={onChange}
            placeholder={
              form.direction === "borrowing"
                ? isEn ? "e.g. Car loan" : "VD: Vay mua xe"
                : isEn ? "e.g. Lent to Alex" : "VD: Cho Minh mượn"
            }
            containerClassName=""
            required
          />
          <Input
            label={
              form.direction === "borrowing"
                ? isEn ? "Lender" : "Bên cho vay"
                : isEn ? "Borrower" : "Người vay"
            }
            name="counterparty_name"
            value={form.counterparty_name}
            onChange={onChange}
            placeholder="Vietcombank / Nguyen Van A"
            containerClassName=""
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label={isEn ? "Counterparty type" : "Loại đối tác"}
            name="counterparty_type"
            value={form.counterparty_type}
            onChange={onChange}
          >
            <option value="person">{isEn ? "Person / Family" : "Cá nhân / Người thân"}</option>
            <option value="bank">{isEn ? "Bank" : "Ngân hàng"}</option>
            <option value="organization">{isEn ? "Organization" : "Tổ chức tài chính"}</option>
          </Select>

          {!isEdit && (
            <MoneyInput
              label={isEn ? "Principal amount" : "Số tiền gốc"}
              name="principal"
              value={form.principal}
              onChange={(e) => setForm((prev) => ({ ...prev, principal: e.target.value }))}
              currency={form.currency_code}
              required
            />
          )}
        </div>

        {!isEdit && (
          <div className="rounded-[12px] border border-border bg-surface-2 p-3.5 space-y-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({ ...prev, disburse_via_account: false }))
                }
                className={[
                  "cursor-pointer rounded-[10px] border p-3 text-left transition-colors",
                  !form.disburse_via_account
                    ? "border-brand bg-brand-soft/60"
                    : "border-border bg-surface hover:bg-surface-2",
                ].join(" ")}
              >
                <strong className="block text-xs font-semibold text-ink-primary">
                  {isEn
                    ? "Record pending debt (no wallet change)"
                    : "Ghi nợ treo (không cộng ví)"}
                </strong>
                <span className="mt-0.5 block text-[11px] leading-snug text-ink-muted">
                  {isEn
                    ? "Installments / Paid by friend / Existing debt"
                    : "Mua trả góp / Bạn trả hộ / Nợ cũ — chỉ ghi sổ theo dõi"}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({ ...prev, disburse_via_account: true }))
                }
                className={[
                  "cursor-pointer rounded-[10px] border p-3 text-left transition-colors",
                  form.disburse_via_account
                    ? "border-brand bg-brand-soft/60"
                    : "border-border bg-surface hover:bg-surface-2",
                ].join(" ")}
              >
                <strong className="block text-xs font-semibold text-ink-primary">
                  {isEn
                    ? "Disburse cash via wallet"
                    : "Giải ngân tiền mặt vào ví"}
                </strong>
                <span className="mt-0.5 block text-[11px] leading-snug text-ink-muted">
                  {isEn
                    ? "Adjusts wallet balance (excluded from monthly budget)"
                    : "Tự cộng/trừ số dư ví hiện tại (không lệch Ngân sách)"}
                </span>
              </button>
            </div>

            {form.disburse_via_account ? (
              <Select
                label={form.direction === "borrowing" ? "Ví nhận tiền vay" : "Ví xuất tiền cho vay"}
                name="account_id"
                value={form.account_id}
                onChange={onChange}
              >
                <option value="">-- Chọn ví --</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.currency_code})
                  </option>
                ))}
              </Select>
            ) : (
              <MoneyInput
                label="Dư nợ gốc còn lại hiện tại (để trống = bằng số tiền gốc)"
                name="outstanding_balance"
                value={form.outstanding_balance}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, outstanding_balance: e.target.value }))
                }
                currency={form.currency_code}
              />
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Input
            label="Lãi suất (%/năm)"
            name="interest_rate"
            type="number"
            step="0.1"
            min="0"
            value={form.interest_rate}
            onChange={onChange}
            containerClassName=""
          />
          <Select
            label="Kiểu tính lãi"
            name="interest_type"
            value={form.interest_type}
            onChange={onChange}
          >
            <option value="none">Không lãi (0%)</option>
            <option value="reducing_balance">Dư nợ giảm dần</option>
            <option value="flat">Lãi phẳng trên gốc</option>
          </Select>
          <Input
            label="Kỳ hạn (tháng)"
            name="term_months"
            type="number"
            min="1"
            max="600"
            value={form.term_months}
            onChange={onChange}
            placeholder="Không bắt buộc"
            containerClassName=""
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {!isEdit && (
            <Input
              label="Ngày bắt đầu"
              name="start_date"
              type="date"
              value={form.start_date}
              onChange={onChange}
              containerClassName=""
              required
            />
          )}
          <Input
            label="Ngày đáo hạn (bỏ trống = linh hoạt)"
            name="due_date"
            type="date"
            value={form.due_date}
            onChange={onChange}
            containerClassName=""
          />
        </div>

        <Input
          label="Ghi chú"
          name="note"
          value={form.note}
          onChange={onChange}
          placeholder="Điều kiện trả, thông tin liên hệ…"
          containerClassName=""
        />

        <div className="flex justify-end gap-2 border-t border-border-soft pt-3">
          <Button variant="secondary" onClick={onClose} disabled={isPending}>
            {isEn ? "Cancel" : "Hủy"}
          </Button>
          <Button type="submit" loading={isPending}>
            {isEdit
              ? isEn ? "Save changes" : "Lưu thay đổi"
              : isEn ? "Create record" : "Tạo khoản ghi sổ"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

import { useMemo, useState } from "react";
import { useAccounts } from "@/features/accounts";
import { Button, FormError, Input, Modal, Select } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { formatMoney } from "@/shared/lib/formatMoney";
import { goalErrorMessage } from "../errorMessages";
import { useContributeGoal } from "../hooks";

export default function GoalContributeModal({
  goal,
  currency = "VND",
  onClose,
  onContributed,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const { data: accountsData, isLoading: loadingAccounts } = useAccounts({
    includeArchived: false,
  });

  const eligibleAccounts = useMemo(
    () =>
      (accountsData?.accounts ?? []).filter(
        (a) => !a.is_archived && a.currency_code === currency
      ),
    [accountsData?.accounts, currency]
  );

  const foreignActiveCount = useMemo(
    () =>
      (accountsData?.accounts ?? []).filter(
        (a) => !a.is_archived && a.currency_code !== currency
      ).length,
    [accountsData?.accounts, currency]
  );

  const [accountId, setAccountId] = useState("");
  const effectiveAccountId = accountId || eligibleAccounts[0]?.id || "";
  const [amount, setAmount] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [serverError, setServerError] = useState("");

  const contributeMutation = useContributeGoal();

  if (!goal) return null;

  const remainingNum = Number(goal.remaining ?? 0);

  function handleSubmit(e) {
    e.preventDefault();
    setFieldError("");
    setServerError("");

    if (!effectiveAccountId) {
      setServerError(
        isEn
          ? `Please select a source wallet in ${currency}.`
          : `Vui lòng chọn ví nguồn có đơn vị tiền tệ ${currency}.`
      );
      return;
    }

    const num = Number(amount);
    if (!amount || Number.isNaN(num) || num <= 0) {
      setFieldError(
        isEn
          ? "Contribution amount must be greater than 0"
          : "Số tiền góp phải lớn hơn 0"
      );
      return;
    }
    if (num > remainingNum) {
      setFieldError(
        isEn
          ? `Contribution cannot exceed the remaining target (${formatMoney(remainingNum, currency)})`
          : `Số tiền góp không được vượt quá phần còn thiếu (${formatMoney(remainingNum, currency)})`
      );
      return;
    }

    contributeMutation.mutate(
      {
        goalId: goal.id,
        data: {
          account_id: effectiveAccountId,
          amount: String(amount).trim(),
        },
      },
      {
        onSuccess: (res) => {
          onContributed?.(res);
          onClose();
        },
        onError: (err) => setServerError(goalErrorMessage(err)),
      }
    );
  }

  return (
    <Modal
      title={isEn ? `Contribute — ${goal.name}` : `Góp tiền — ${goal.name}`}
      subtitle={
        isEn
          ? `${formatMoney(goal.remaining, currency)} remaining to reach 100%`
          : `Còn thiếu ${formatMoney(goal.remaining, currency)} để hoàn thành 100% mục tiêu`
      }
      titleId="goal-contribute-title"
      size="md"
      onClose={onClose}
      disableClose={contributeMutation.isPending}
    >
      <FormError message={serverError} />

      <form onSubmit={handleSubmit} noValidate>
        <Select
          id="gc-account"
          label={
            isEn
              ? `Source wallet (${currency}) *`
              : `Trích từ ví (${currency}) *`
          }
          containerClassName="mb-4"
          value={effectiveAccountId}
          disabled={loadingAccounts || eligibleAccounts.length === 0}
          onChange={(e) => setAccountId(e.target.value)}
        >
          {eligibleAccounts.length === 0 ? (
            <option value="">
              {isEn
                ? `No active ${currency} wallets available`
                : `Chưa có ví ${currency} đang hoạt động`}
            </option>
          ) : (
            eligibleAccounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name} ({isEn ? "Balance:" : "Số dư:"}{" "}
                {formatMoney(acc.current_balance, acc.currency_code)})
              </option>
            ))
          )}
        </Select>

        {foreignActiveCount > 0 && (
          <p className="-mt-2 mb-4 text-xs text-ink-muted">
            {isEn
              ? `Note: Only wallets matching the default currency (${currency}) are shown.`
              : `Lưu ý: Chỉ hiển thị các ví cùng đơn vị tiền tệ mặc định (${currency}).`}
          </p>
        )}

        <Input
          label={
            isEn
              ? `Contribution amount (${currency}) *`
              : `Số tiền góp (${currency}) *`
          }
          type="number"
          min="0.01"
          max={String(goal.remaining)}
          step="any"
          placeholder={
            isEn
              ? "Enter amount to contribute…"
              : "Nhập số tiền muốn trích quỹ…"
          }
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value);
            setFieldError("");
            setServerError("");
          }}
          error={fieldError}
        />

        {remainingNum > 0 && (
          <div className="-mt-2 mb-4 flex justify-end">
            <button
              type="button"
              onClick={() => {
                setAmount(String(goal.remaining));
                setFieldError("");
              }}
              className="cursor-pointer text-xs font-semibold text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-brand-600"
            >
              {isEn
                ? `Contribute full remaining (${formatMoney(goal.remaining, currency)})`
                : `Góp đủ phần còn thiếu (${formatMoney(goal.remaining, currency)})`}
            </button>
          </div>
        )}

        <p className="mb-4 rounded-2xl bg-brand-50 px-4 py-3 text-xs leading-relaxed text-ink-secondary">
          {isEn ? (
            <>
              The system will automatically deduct the source wallet balance and
              create an expense transaction under <strong>Savings (SAVING)</strong>{" "}
              in a single atomic operation.
            </>
          ) : (
            <>
              Hệ thống sẽ tự động trừ số dư ví nguồn và tạo giao dịch chi tiêu gắn
              với danh mục <strong>Tiết kiệm (SAVING)</strong> trong một giao dịch
              nguyên tử.
            </>
          )}
        </p>

        <div className="flex justify-end gap-2.5 border-t border-border-soft pt-4">
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={contributeMutation.isPending}
          >
            {isEn ? "Cancel" : "Hủy"}
          </Button>
          <Button
            type="submit"
            loading={contributeMutation.isPending}
            disabled={eligibleAccounts.length === 0}
          >
            {isEn ? "Confirm contribution" : "Xác nhận góp quỹ"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

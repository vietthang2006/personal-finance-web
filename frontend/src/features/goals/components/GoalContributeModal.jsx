import { useMemo, useState } from "react";
import { useAccounts } from "@/features/accounts";
import { Button, FormError, Input, Modal, Select } from "@/shared/components";
import { formatMoney } from "@/shared/lib/formatMoney";
import { goalErrorMessage } from "../errorMessages";
import { useContributeGoal } from "../hooks";

export default function GoalContributeModal({
  goal,
  currency = "VND",
  onClose,
  onContributed,
}) {
  const { data: accountsData, isLoading: loadingAccounts } = useAccounts({
    includeArchived: false,
  });

  // Quy tắc BR-G03: chỉ ví đang hoạt động và cùng loại tiền tệ mặc định của người dùng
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
      setServerError(`Vui lòng chọn ví nguồn có đơn vị tiền tệ ${currency}.`);
      return;
    }

    const num = Number(amount);
    if (!amount || Number.isNaN(num) || num <= 0) {
      setFieldError("Số tiền góp phải lớn hơn 0");
      return;
    }
    if (num > remainingNum) {
      setFieldError(
        `Số tiền góp không được vượt quá phần còn thiếu (${formatMoney(remainingNum, currency)})`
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
      title={`Góp tiền — ${goal.name}`}
      subtitle={`Còn thiếu ${formatMoney(goal.remaining, currency)} để hoàn thành 100% mục tiêu`}
      titleId="goal-contribute-title"
      size="md"
      onClose={onClose}
      disableClose={contributeMutation.isPending}
    >
      <FormError message={serverError} />

      <form onSubmit={handleSubmit} noValidate>
        <Select
          id="gc-account"
          label={`Trích từ ví (${currency}) *`}
          containerClassName="mb-4"
          value={effectiveAccountId}
          disabled={loadingAccounts || eligibleAccounts.length === 0}
          onChange={(e) => setAccountId(e.target.value)}
        >
          {eligibleAccounts.length === 0 ? (
            <option value="">
              Chưa có ví {currency} đang hoạt động
            </option>
          ) : (
            eligibleAccounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name} (Số dư:{" "}
                {formatMoney(acc.current_balance, acc.currency_code)})
              </option>
            ))
          )}
        </Select>

        {foreignActiveCount > 0 && (
          <p className="-mt-2 mb-4 text-xs text-ink-muted">
            Lưu ý: Chỉ hiển thị các ví cùng đơn vị tiền tệ mặc định ({currency}).
          </p>
        )}

        <Input
          label={`Số tiền góp (${currency}) *`}
          type="number"
          min="0.01"
          max={String(goal.remaining)}
          step="any"
          placeholder="Nhập số tiền muốn trích quỹ..."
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
              className="cursor-pointer text-xs font-medium text-brand hover:underline"
            >
              Góp đủ phần còn thiếu ({formatMoney(goal.remaining, currency)})
            </button>
          </div>
        )}

        <p className="mb-4 rounded-lg border border-border bg-surface-subtle px-3 py-2.5 text-xs text-ink-secondary">
          Hệ thống sẽ tự động trừ số dư ví nguồn và tạo giao dịch chi tiêu gắn với
          danh mục <strong>Tiết kiệm (SAVING)</strong> trong một giao dịch nguyên tử.
        </p>

        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={contributeMutation.isPending}
          >
            Hủy
          </Button>
          <Button
            type="submit"
            loading={contributeMutation.isPending}
            disabled={eligibleAccounts.length === 0}
          >
            Xác nhận góp quỹ
          </Button>
        </div>
      </form>
    </Modal>
  );
}

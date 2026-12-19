import { useState } from "react";
import { AlertTriangle, Calendar, CheckCircle2, Edit3, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  ConfirmDialog,
  Drawer,
  ProgressBar,
  SegmentedControl,
  Spinner,
} from "@/shared/components";
import { formatDate, formatDateTime } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import { useI18n } from "@/shared/i18n/i18nContext";
import {
  useDeleteLoan,
  useLoanDetail,
  useLoanSchedule,
  useMarkLoanDefaulted,
} from "../hooks";

const DUE_BADGE = {
  overdue: { vi: "Quá hạn", en: "Overdue", variant: "danger" },
  due_soon: { vi: "Sắp đến hạn", en: "Due soon", variant: "warning" },
  upcoming: { vi: "Còn hạn", en: "Upcoming", variant: "brand" },
  flexible: { vi: "Linh hoạt", en: "Flexible", variant: "neutral" },
  settled: { vi: "Đã tất toán", en: "Settled", variant: "income" },
};

export default function LoanDetailDrawer({ loanId, onClose, onEdit, onPay }) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [innerTab, setInnerTab] = useState("payments");
  const [confirmAction, setConfirmAction] = useState(null); // "delete" | "default"

  const { data: loan, isLoading } = useLoanDetail(loanId, Boolean(loanId));
  const { data: schedule, isLoading: scheduleLoading } = useLoanSchedule(
    loanId,
    Boolean(loanId) && innerTab === "schedule"
  );

  const deleteMutation = useDeleteLoan();
  const defaultMutation = useMarkLoanDefaulted();

  async function handleConfirm() {
    if (!loan) return;
    if (confirmAction === "delete") {
      await deleteMutation.mutateAsync(loan.id);
      setConfirmAction(null);
      onClose();
    } else if (confirmAction === "default") {
      await defaultMutation.mutateAsync(loan.id);
      setConfirmAction(null);
    }
  }

  return (
    <>
      <Drawer
        open={Boolean(loanId)}
        onClose={onClose}
        title={loan?.name || "Chi tiết khoản vay / cho vay"}
        size="lg"
      >
        {isLoading || !loan ? (
          <Spinner label="Đang tải chi tiết…" />
        ) : (
          <div className="space-y-5">
            {/* Status & Header Summary */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant={loan.direction === "borrowing" ? "expense" : "income"}
                  size="sm"
                >
                  {loan.direction === "borrowing"
                    ? isEn ? "Borrowing (Liability)" : "Đi vay (Nợ phải trả)"
                    : isEn ? "Lending (Receivable)" : "Cho vay (Phải thu)"}
                </Badge>
                <Badge
                  variant={(DUE_BADGE[loan.due_status] ?? DUE_BADGE.flexible).variant}
                  size="sm"
                >
                  {isEn
                    ? (DUE_BADGE[loan.due_status] ?? DUE_BADGE.flexible).en
                    : (DUE_BADGE[loan.due_status] ?? DUE_BADGE.flexible).vi}
                </Badge>
                {loan.status === "defaulted" && (
                  <Badge variant="danger" size="sm">
                    Nợ khó đòi
                  </Badge>
                )}
              </div>
              <span className="text-xs text-ink-muted">
                Đối tác: <strong className="text-ink-primary">{loan.counterparty_name}</strong>
              </span>
            </div>

            {/* Progress Box */}
            <div className="rounded-[14px] border border-border bg-surface-2 p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <p className="text-[11px] text-ink-muted">Gốc ban đầu</p>
                  <p className="text-financial-value text-sm text-ink-primary">
                    {formatMoney(loan.principal, loan.currency_code)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-ink-muted">Còn đang treo</p>
                  <p className="text-financial-value text-sm text-expense">
                    {formatMoney(loan.outstanding_balance, loan.currency_code)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-ink-muted">Đã trả / thu gốc</p>
                  <p className="text-financial-value text-sm text-income">
                    {formatMoney(loan.paid_principal, loan.currency_code)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-ink-muted">Lãi đã ghi nhận</p>
                  <p className="text-financial-value text-sm text-ink-secondary">
                    {formatMoney(loan.paid_interest, loan.currency_code)}
                  </p>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-ink-muted tabular-nums">
                  <span>Tiến độ hoàn gốc</span>
                  <span className="font-semibold text-ink-primary">
                    {Number(loan.progress_percent || 0).toFixed(1)}%
                  </span>
                </div>
                <ProgressBar value={Number(loan.progress_percent || 0)} />
              </div>

              <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-border-soft pt-2.5 text-xs text-ink-muted">
                <span>Ngày bắt đầu: {formatDate(loan.start_date)}</span>
                <span>
                  Đáo hạn: {loan.due_date ? formatDate(loan.due_date) : "Linh hoạt"}
                </span>
                <span>
                  {isEn ? "Interest rate" : "Lãi suất"}: {loan.interest_rate}%/
                  {isEn ? "yr" : "năm"} (
                  {loan.interest_type === "reducing_balance"
                    ? isEn
                      ? "Reducing balance"
                      : "Dư nợ giảm dần"
                    : loan.interest_type === "flat" || loan.interest_type === "flat_rate"
                      ? isEn
                        ? "Flat rate"
                        : "Lãi phẳng"
                      : loan.interest_type === "simple"
                        ? isEn
                          ? "Simple interest"
                          : "Lãi đơn"
                        : loan.interest_type === "compound"
                          ? isEn
                            ? "Compound"
                            : "Lãi kép"
                          : isEn
                            ? "Fixed"
                            : "Cố định"}
                  )
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              {loan.status === "active" && (
                <Button size="sm" onClick={() => onPay(loan)}>
                  <CheckCircle2 className="size-3.5" />
                  <span>{loan.direction === "borrowing" ? "Ghi nhận trả nợ" : "Ghi nhận thu nợ"}</span>
                </Button>
              )}
              <Button variant="secondary" size="sm" onClick={() => onEdit(loan)}>
                <Edit3 className="size-3.5" />
                <span>Chỉnh sửa</span>
              </Button>
              {loan.status === "active" && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setConfirmAction("default")}
                >
                  <AlertTriangle className="size-3.5 text-warning" />
                  <span>Đánh dấu khó đòi</span>
                </Button>
              )}
              {(loan.payments?.length ?? 0) === 0 && (
                <Button
                  variant="danger-subtle"
                  size="sm"
                  onClick={() => setConfirmAction("delete")}
                >
                  <Trash2 className="size-3.5" />
                  <span>Xóa</span>
                </Button>
              )}
            </div>

            {/* Inner Tabs: History vs Schedule */}
            <SegmentedControl
              size="sm"
              ariaLabel="Chi tiết khoản vay"
              value={innerTab}
              onChange={setInnerTab}
              options={[
                { value: "payments", label: "Lịch sử thanh toán", count: loan.payments?.length ?? 0 },
                { value: "schedule", label: "Lịch trả góp dự kiến" },
              ]}
            />

            {innerTab === "payments" ? (
              loan.payments && loan.payments.length > 0 ? (
                <div className="divide-y divide-border-soft rounded-[12px] border border-border">
                  {loan.payments.map((p) => (
                    <div key={p.id} className="flex items-start justify-between gap-3 px-4 py-3 text-xs">
                      <div className="space-y-0.5">
                        <p className="font-semibold text-ink-primary">
                          {p.settlement_account_name || "Ví thanh toán"}
                        </p>
                        <p className="font-technical text-[11px] text-ink-muted">
                          {formatDateTime(p.paid_at)}
                        </p>
                        {p.note && <p className="text-ink-secondary">{p.note}</p>}
                      </div>
                      <div className="text-right tabular-nums">
                        <p className="font-semibold text-ink-primary">
                          {formatMoney(p.amount, loan.currency_code)}
                        </p>
                        <p className="text-[11px] text-ink-muted">
                          Gốc: {formatMoney(p.principal_amount, loan.currency_code)}
                          {Number(p.interest_amount) > 0
                            ? ` · Lãi: ${formatMoney(p.interest_amount, loan.currency_code)}`
                            : ""}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-[12px] border border-dashed border-border p-6 text-center text-xs text-ink-muted">
                  Chưa có lần trả / thu nợ nào được ghi nhận.
                </p>
              )
            ) : scheduleLoading ? (
              <Spinner label="Đang tính lịch trả góp…" />
            ) : schedule && schedule.items?.length > 0 ? (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2 rounded-[10px] border border-border-soft bg-surface-2 p-3 text-xs">
                  <div>
                    <p className="text-[11px] text-ink-muted">Tổng gốc</p>
                    <p className="font-semibold text-ink-primary tabular-nums">
                      {formatMoney(schedule.total_principal, loan.currency_code)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-ink-muted">Tổng lãi dự kiến</p>
                    <p className="font-semibold text-warning tabular-nums">
                      {formatMoney(schedule.total_interest, loan.currency_code)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-ink-muted">Tổng phải trả</p>
                    <p className="font-semibold text-ink-primary tabular-nums">
                      {formatMoney(schedule.total_payable, loan.currency_code)}
                    </p>
                  </div>
                </div>
                <div className="max-h-72 overflow-y-auto rounded-[12px] border border-border">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 border-b border-border bg-surface-2 text-[11px] text-ink-muted">
                      <tr>
                        <th className="px-3 py-2">Kỳ</th>
                        <th className="px-3 py-2">Ngày</th>
                        <th className="px-3 py-2 text-right">Gốc</th>
                        <th className="px-3 py-2 text-right">Lãi</th>
                        <th className="px-3 py-2 text-right">Tổng kỳ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-soft tabular-nums">
                      {schedule.items.map((it) => (
                        <tr key={it.period}>
                          <td className="px-3 py-2 font-medium">#{it.period}</td>
                          <td className="px-3 py-2 font-technical text-ink-muted">
                            {it.due_date ? formatDate(it.due_date) : "—"}
                          </td>
                          <td className="px-3 py-2 text-right">
                            {formatMoney(it.principal_payment, loan.currency_code)}
                          </td>
                          <td className="px-3 py-2 text-right text-ink-muted">
                            {formatMoney(it.interest_payment, loan.currency_code)}
                          </td>
                          <td className="px-3 py-2 text-right font-semibold text-ink-primary">
                            {formatMoney(it.total_payment, loan.currency_code)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1.5 rounded-[12px] border border-dashed border-border p-6 text-center text-xs text-ink-muted">
                <Calendar className="size-5 opacity-60" />
                <p>Chưa có lịch trả góp (cần nhập kỳ hạn tháng hoặc lãi suất).</p>
              </div>
            )}
          </div>
        )}
      </Drawer>

      {confirmAction && (
        <ConfirmDialog
          onClose={() => setConfirmAction(null)}
          onConfirm={handleConfirm}
          loading={deleteMutation.isPending || defaultMutation.isPending}
          title={
            confirmAction === "delete"
              ? isEn
                ? "Delete loan / lending record?"
                : "Xóa khoản vay / cho vay?"
              : isEn
                ? "Mark as defaulted?"
                : "Đánh dấu nợ khó đòi?"
          }
          description={
            confirmAction === "delete"
              ? isEn
                ? "If this record was disbursed via a wallet, the system will automatically refund the wallet balance and remove the corresponding disbursement transaction."
                : "Nếu khoản này đã giải ngân qua ví, hệ thống sẽ tự động hoàn lại số dư ví và xóa giao dịch giải ngân tương ứng."
              : isEn
                ? "This balance will be marked as defaulted without changing current wallet balances."
                : "Khoản treo sẽ chuyển sang trạng thái nợ khó đòi và không làm thay đổi số dư các ví hiện tại."
          }
          cancelLabel={isEn ? "Cancel" : "Hủy"}
          confirmLabel={
            confirmAction === "delete"
              ? isEn ? "Delete now" : "Xóa ngay"
              : isEn ? "Confirm" : "Xác nhận"
          }
          danger
        />
      )}
    </>
  );
}

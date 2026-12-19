import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, HandCoins, Plus } from "lucide-react";
import { useI18n } from "@/shared/i18n/i18nContext";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageContainer,
  PageHeader,
  ProgressBar,
  SegmentedControl,
  Spinner,
  StatTile,
} from "@/shared/components";
import { formatDate } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import CreditCardStatementsTab from "../components/CreditCardStatementsTab";
import LoanDetailDrawer from "../components/LoanDetailDrawer";
import LoanFormModal from "../components/LoanFormModal";
import LoanPaymentModal from "../components/LoanPaymentModal";
import { useLoans, useLoanSummary } from "../hooks";

const DUE_META = {
  overdue: { vi: "Quá hạn", en: "Overdue", variant: "danger" },
  due_soon: { vi: "Sắp đến hạn", en: "Due soon", variant: "warning" },
  upcoming: { vi: "Còn hạn", en: "Upcoming", variant: "brand" },
  flexible: { vi: "Linh hoạt", en: "Flexible", variant: "neutral" },
  settled: { vi: "Đã tất toán", en: "Settled", variant: "income" },
};

export default function LoansPage() {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [tab, setTab] = useState("all"); // all | borrowing | lending | statements
  const [statusFilter, setStatusFilter] = useState("active");
  const [createOpen, setCreateOpen] = useState(false);
  const [editLoan, setEditLoan] = useState(null);
  const [payLoan, setPayLoan] = useState(null);
  const [detailLoanId, setDetailLoanId] = useState(null);

  const summaryQuery = useLoanSummary();
  const loansQuery = useLoans({
    direction: tab === "borrowing" || tab === "lending" ? tab : undefined,
    status: statusFilter === "all" ? undefined : statusFilter,
  });

  const summary = summaryQuery.data;
  const currency = summary?.currency || "VND";
  const loans = Array.isArray(loansQuery.data) ? loansQuery.data : [];

  return (
    <PageContainer>
      <PageHeader
        title={isEn ? "Loans & Lending" : "Vay & Cho vay"}
        subtitle={
          isEn
            ? "Track borrowing and lending with suspended principal — keeping monthly budgets accurate."
            : "Theo dõi 2 chiều khoản đi vay và cho vay theo cơ chế gốc treo — không làm lệch Ngân sách chi tiêu tháng."
        }
        actions={
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" strokeWidth={2.1} />
            <span>{isEn ? "Add loan / lending" : "Thêm khoản vay / cho vay"}</span>
          </Button>
        }
      />

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label={isEn ? "Total borrowing outstanding" : "Tổng đi vay đang treo"}
          value={formatMoney(summary?.total_borrowing_outstanding ?? "0", currency)}
          valueClassName="text-expense"
          sub={
            isEn
              ? `${summary?.active_borrowing_count ?? 0} active loan(s)`
              : `${summary?.active_borrowing_count ?? 0} khoản đang mở`
          }
        />
        <StatTile
          label={isEn ? "Total lending receivable" : "Tổng cho vay đang treo"}
          value={formatMoney(summary?.total_lending_outstanding ?? "0", currency)}
          valueClassName="text-income"
          sub={
            isEn
              ? `${summary?.active_lending_count ?? 0} receivable(s)`
              : `${summary?.active_lending_count ?? 0} khoản phải thu`
          }
        />
        <StatTile
          label={isEn ? "Net loan position" : "Vị thế nợ ròng"}
          value={formatMoney(summary?.net_loan_position ?? "0", currency)}
          valueClassName={
            Number(summary?.net_loan_position ?? 0) >= 0
              ? "text-income"
              : "text-expense"
          }
          sub={isEn ? "Lending − Borrowing" : "Cho vay − Đi vay"}
        />
        <StatTile
          label={isEn ? "Due attention" : "Cần chú ý hạn trả"}
          value={
            isEn
              ? `${(summary?.overdue_count ?? 0) + (summary?.due_soon_count ?? 0)} item(s)`
              : `${(summary?.overdue_count ?? 0) + (summary?.due_soon_count ?? 0)} khoản`
          }
          valueClassName={
            (summary?.overdue_count ?? 0) > 0 ? "text-danger" : "text-ink-primary"
          }
          sub={
            isEn
              ? `${summary?.overdue_count ?? 0} overdue · ${summary?.due_soon_count ?? 0} due in 7d`
              : `${summary?.overdue_count ?? 0} quá hạn · ${summary?.due_soon_count ?? 0} sắp hạn 7 ngày`
          }
        />
      </div>

      {/* Tabs + Status Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          size="sm"
          ariaLabel={isEn ? "Loan ledger view" : "Phân loại sổ vay"}
          value={tab}
          onChange={setTab}
          options={[
            { value: "all", label: isEn ? "All" : "Tất cả" },
            { value: "borrowing", label: isEn ? "Borrowing (Owed)" : "Đi vay (Mình nợ)" },
            { value: "lending", label: isEn ? "Lending (Receivable)" : "Cho vay (Phải thu)" },
            { value: "statements", label: isEn ? "Card Statements" : "Sao kê thẻ tín dụng" },
          ]}
        />

        {tab !== "statements" && (
          <SegmentedControl
            size="sm"
            ariaLabel={isEn ? "Loan status" : "Trạng thái khoản vay"}
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: "active", label: isEn ? "Active" : "Đang mở" },
              { value: "paid", label: isEn ? "Paid" : "Đã tất toán" },
              { value: "defaulted", label: isEn ? "Defaulted" : "Khó đòi" },
              { value: "all", label: isEn ? "All" : "Tất cả" },
            ]}
          />
        )}
      </div>

      {tab === "statements" ? (
        <CreditCardStatementsTab />
      ) : loansQuery.isLoading ? (
        <Spinner label={isEn ? "Loading loans…" : "Đang tải danh sách khoản vay…"} />
      ) : loansQuery.isError ? (
        <ErrorState
          message={
            loansQuery.error?.message ||
            (isEn
              ? "Could not load loans & lending data."
              : "Không thể tải dữ liệu vay & cho vay.")
          }
          onRetry={() => loansQuery.refetch()}
        />
      ) : loans.length === 0 ? (
        <EmptyState
          icon={<HandCoins className="size-6" />}
          title={
            isEn
              ? "No loans or lending records yet"
              : "Chưa có khoản vay hoặc cho vay nào"
          }
          description={
            isEn
              ? "Record borrowing or money lent to friends/family to track suspended principal and repayment schedules."
              : "Ghi nhận khoản đi vay hoặc cho bạn bè/người thân mượn để theo dõi gốc treo và lịch trả góp minh bạch."
          }
          action={
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" />
              <span>{isEn ? "Add first record" : "Tạo khoản đầu tiên"}</span>
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {loans.map((loan) => {
            const isBorrow = loan.direction === "borrowing";
            const due = DUE_META[loan.due_status] ?? DUE_META.flexible;
            return (
              <Card
                key={loan.id}
                padding="sm"
                interactive
                className="cursor-pointer space-y-3"
                onClick={() => setDetailLoanId(loan.id)}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={[
                        "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-[10px] border",
                        isBorrow
                          ? "border-expense-border bg-expense-bg text-expense"
                          : "border-income-border bg-income-bg text-income",
                      ].join(" ")}
                    >
                      {isBorrow ? (
                        <ArrowUpRight className="size-4" />
                      ) : (
                        <ArrowDownLeft className="size-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink-primary">
                        {loan.name}
                      </p>
                      <p className="truncate text-xs text-ink-muted">
                        {isBorrow
                          ? isEn
                            ? "Borrowing"
                            : "Nợ"
                          : isEn
                            ? "Lending"
                            : "Cho vay"}{" "}
                        · {loan.counterparty_name}
                      </p>
                    </div>
                  </div>

                  <Badge variant={due.variant} size="sm">
                    {isEn ? due.en : due.vi}
                  </Badge>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs text-ink-muted">
                      {isEn ? "Remaining" : "Còn lại"}
                    </span>
                    <span
                      className={[
                        "text-financial-value text-base",
                        isBorrow ? "text-expense" : "text-income",
                      ].join(" ")}
                    >
                      {formatMoney(loan.outstanding_balance, loan.currency_code)}
                    </span>
                  </div>
                  <ProgressBar value={Number(loan.progress_percent || 0)} />
                  <div className="flex justify-between text-[11px] text-ink-muted tabular-nums">
                    <span>
                      {isEn ? "Principal" : "Gốc"}:{" "}
                      {formatMoney(loan.principal, loan.currency_code)} (
                      {Number(loan.progress_percent || 0).toFixed(0)}%)
                    </span>
                    <span>
                      {loan.due_date
                        ? isEn
                          ? `Due ${formatDate(loan.due_date)}`
                          : `Hạn ${formatDate(loan.due_date)}`
                        : isEn
                          ? "Flexible"
                          : "Không kỳ hạn"}
                    </span>
                  </div>
                </div>

                <div
                  className="flex items-center justify-end gap-2 border-t border-border-soft pt-2.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  {loan.status === "active" && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setPayLoan(loan)}
                    >
                      {isBorrow
                        ? isEn
                          ? "Record repayment"
                          : "Trả nợ"
                        : isEn
                          ? "Collect payment"
                          : "Thu nợ"}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setDetailLoanId(loan.id)}
                  >
                    {isEn ? "Details" : "Chi tiết"}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {createOpen && (
        <LoanFormModal
          defaultDirection={tab === "lending" ? "lending" : "borrowing"}
          onClose={() => setCreateOpen(false)}
        />
      )}
      {editLoan && (
        <LoanFormModal loan={editLoan} onClose={() => setEditLoan(null)} />
      )}
      {payLoan && (
        <LoanPaymentModal loan={payLoan} onClose={() => setPayLoan(null)} />
      )}
      <LoanDetailDrawer
        loanId={detailLoanId}
        onClose={() => setDetailLoanId(null)}
        onEdit={(l) => {
          setDetailLoanId(null);
          setEditLoan(l);
        }}
        onPay={(l) => setPayLoan(l)}
      />
    </PageContainer>
  );
}

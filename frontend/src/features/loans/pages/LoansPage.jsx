import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, HandCoins, Plus } from "lucide-react";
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
  overdue: { label: "Quá hạn", variant: "danger" },
  due_soon: { label: "Sắp đến hạn", variant: "warning" },
  upcoming: { label: "Còn hạn", variant: "brand" },
  flexible: { label: "Linh hoạt", variant: "neutral" },
  settled: { label: "Đã tất toán", variant: "income" },
};

export default function LoansPage() {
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
        title="Vay & Cho vay"
        subtitle="Theo dõi 2 chiều khoản đi vay và cho vay theo cơ chế gốc treo — không làm lệch Ngân sách chi tiêu tháng."
        actions={
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" strokeWidth={2.1} />
            <span>Thêm khoản vay / cho vay</span>
          </Button>
        }
      />

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label="Tổng đi vay đang treo"
          value={formatMoney(summary?.total_borrowing_outstanding ?? "0", currency)}
          valueClassName="text-expense"
          sub={`${summary?.active_borrowing_count ?? 0} khoản đang mở`}
        />
        <StatTile
          label="Tổng cho vay đang treo"
          value={formatMoney(summary?.total_lending_outstanding ?? "0", currency)}
          valueClassName="text-income"
          sub={`${summary?.active_lending_count ?? 0} khoản phải thu`}
        />
        <StatTile
          label="Vị thế nợ ròng"
          value={formatMoney(summary?.net_loan_position ?? "0", currency)}
          valueClassName={
            Number(summary?.net_loan_position ?? 0) >= 0
              ? "text-income"
              : "text-expense"
          }
          sub="Cho vay − Đi vay"
        />
        <StatTile
          label="Cần chú ý hạn trả"
          value={`${(summary?.overdue_count ?? 0) + (summary?.due_soon_count ?? 0)} khoản`}
          valueClassName={
            (summary?.overdue_count ?? 0) > 0 ? "text-danger" : "text-ink-primary"
          }
          sub={`${summary?.overdue_count ?? 0} quá hạn · ${summary?.due_soon_count ?? 0} sắp hạn 7 ngày`}
        />
      </div>

      {/* Tabs + Status Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          size="sm"
          ariaLabel="Phân loại sổ vay"
          value={tab}
          onChange={setTab}
          options={[
            { value: "all", label: "Tất cả" },
            { value: "borrowing", label: "Đi vay (Mình nợ)" },
            { value: "lending", label: "Cho vay (Phải thu)" },
            { value: "statements", label: "Sao kê thẻ tín dụng" },
          ]}
        />

        {tab !== "statements" && (
          <SegmentedControl
            size="sm"
            ariaLabel="Trạng thái khoản vay"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: "active", label: "Đang mở" },
              { value: "paid", label: "Đã tất toán" },
              { value: "defaulted", label: "Khó đòi" },
              { value: "all", label: "Tất cả" },
            ]}
          />
        )}
      </div>

      {tab === "statements" ? (
        <CreditCardStatementsTab />
      ) : loansQuery.isLoading ? (
        <Spinner label="Đang tải danh sách khoản vay…" />
      ) : loansQuery.isError ? (
        <ErrorState
          message={loansQuery.error?.message || "Không thể tải dữ liệu vay & cho vay."}
          onRetry={() => loansQuery.refetch()}
        />
      ) : loans.length === 0 ? (
        <EmptyState
          icon={<HandCoins className="size-6" />}
          title="Chưa có khoản vay hoặc cho vay nào"
          description="Ghi nhận khoản đi vay hoặc cho bạn bè/người thân mượn để theo dõi gốc treo và lịch trả góp minh bạch."
          action={
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" />
              <span>Tạo khoản đầu tiên</span>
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
                        {isBorrow ? "Nợ" : "Cho vay"} · {loan.counterparty_name}
                      </p>
                    </div>
                  </div>

                  <Badge variant={due.variant} size="sm">
                    {due.label}
                  </Badge>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs text-ink-muted">Còn lại</span>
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
                      Gốc: {formatMoney(loan.principal, loan.currency_code)} ({Number(loan.progress_percent || 0).toFixed(0)}%)
                    </span>
                    <span>
                      {loan.due_date ? `Hạn ${formatDate(loan.due_date)}` : "Không kỳ hạn"}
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
                      {isBorrow ? "Trả nợ" : "Thu nợ"}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setDetailLoanId(loan.id)}
                  >
                    Chi tiết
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

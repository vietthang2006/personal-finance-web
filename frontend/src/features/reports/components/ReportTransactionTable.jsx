import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { Badge, Button, Card, Money } from "@/shared/components";
import { useI18n } from "@/shared/i18n/i18nContext";
import { translateCategoryName } from "@/shared/lib/categoryLabels";
import { formatDate } from "@/shared/lib/formatDate";

const TABLE_PAGE_SIZE = 15;

export default function ReportTransactionTable({
  transactions = [],
  accountMap = {},
  categoryMap = {},
  title,
}) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(transactions.length / TABLE_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * TABLE_PAGE_SIZE;
  const pageItems = transactions.slice(start, start + TABLE_PAGE_SIZE);

  return (
    <Card tint="default" padding="none">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-soft px-5 py-4">
        <div>
          <h3 className="text-base font-semibold text-ink-primary">
            {title || (isEn ? "Related Transactions" : "Giao dịch liên quan")}
          </h3>
          <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
            {isEn
              ? `${transactions.length} matching transaction(s)`
              : `${transactions.length} giao dịch khớp điều kiện`}
          </p>
        </div>

        <Link
          to="/transactions"
          className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-border bg-surface-2 px-3 text-xs font-semibold text-ink-primary transition-colors hover:border-border-strong hover:bg-surface-hover"
        >
          <span>{isEn ? "Manage in Transactions" : "Mở trang Giao dịch"}</span>
          <ArrowUpRight className="size-3.5 text-brand" strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>

      {transactions.length === 0 ? (
        <div className="px-6 py-10 text-center text-sm text-ink-muted">
          {isEn
            ? "No transactions match the current report filters."
            : "Không có giao dịch nào khớp với bộ lọc báo cáo hiện tại."}
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border-soft bg-surface-2 text-xs font-medium text-ink-muted">
                <tr>
                  <th className="px-5 py-3 font-medium">{isEn ? "Date" : "Ngày"}</th>
                  <th className="px-4 py-3 font-medium">{isEn ? "Merchant / Note" : "Mô tả / Đối tác"}</th>
                  <th className="hidden px-4 py-3 font-medium sm:table-cell">{isEn ? "Category" : "Danh mục"}</th>
                  <th className="hidden px-4 py-3 font-medium md:table-cell">{isEn ? "Wallet" : "Ví"}</th>
                  <th className="px-5 py-3 text-right font-medium">{isEn ? "Amount" : "Số tiền"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-soft">
                {pageItems.map((tx) => {
                  const acc = accountMap[tx.account_id];
                  const cat = tx.category_id ? categoryMap[tx.category_id] : null;
                  const isExpense = tx.kind === "expense";
                  const catLabel = cat?.name
                    ? translateCategoryName(cat.name, cat.code, lang)
                    : isExpense
                      ? isEn
                        ? "Expense"
                        : "Chi tiêu"
                      : isEn
                        ? "Income"
                        : "Thu nhập";

                  const primary =
                    tx.merchant?.trim() || tx.description?.trim() || catLabel;

                  return (
                    <tr key={tx.id} className="hover:bg-surface-2/70">
                      <td className="whitespace-nowrap px-5 py-2.5 font-technical text-xs text-ink-secondary tabular-nums">
                        {formatDate(tx.transaction_date)}
                      </td>
                      <td className="max-w-[260px] px-4 py-2.5">
                        <p className="truncate text-[13.5px] font-medium text-ink-primary">{primary}</p>
                        {tx.merchant?.trim() && tx.description?.trim() && (
                          <p className="truncate text-xs text-ink-muted">{tx.description}</p>
                        )}
                      </td>
                      <td className="hidden px-4 py-2.5 sm:table-cell">
                        <Badge variant="neutral" size="sm">
                          {catLabel}
                        </Badge>
                      </td>
                      <td className="hidden whitespace-nowrap px-4 py-2.5 text-xs text-ink-secondary md:table-cell">
                        {acc?.name ?? tx.account_id}
                      </td>
                      <td className="whitespace-nowrap px-5 py-2.5 text-right">
                        <Money
                          value={
                            isExpense
                              ? -Math.abs(Number(tx.amount))
                              : Math.abs(Number(tx.amount))
                          }
                          currency={acc?.currency_code ?? "VND"}
                          showSign
                          signedColor
                          className="text-[13.5px] font-semibold"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-soft px-5 py-3 text-xs text-ink-secondary">
              <span className="tabular-nums">
                {isEn
                  ? `Page ${safePage} of ${totalPages}`
                  : `Trang ${safePage} / ${totalPages}`}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="size-3.5" />
                  <span>{isEn ? "Previous" : "Trước"}</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  <span>{isEn ? "Next" : "Sau"}</span>
                  <ChevronRight className="size-3.5" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </Card>
  );
}

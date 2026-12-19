import { useState } from "react";
import { CheckCircle2, CreditCard, Plus } from "lucide-react";
import { useAccounts } from "@/features/accounts";
import { todayISODate } from "@/features/transactions";
import { useI18n } from "@/shared/i18n/i18nContext";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  FormError,
  Input,
  Modal,
  MoneyInput,
  Select,
  Spinner,
} from "@/shared/components";
import { formatDate } from "@/shared/lib/formatDate";
import { formatMoney } from "@/shared/lib/formatMoney";
import {
  useCreateCreditCardStatement,
  useCreditCardStatements,
  usePayCreditCardStatement,
} from "../hooks";

export default function CreditCardStatementsTab() {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const { data: accountsData } = useAccounts({ includeArchived: false });
  const allAccounts = (accountsData?.accounts ?? []).filter((a) => !a.is_archived);
  const creditCards = allAccounts.filter((a) => a.kind === "credit_card");
  const cashAccounts = allAccounts.filter((a) => a.kind !== "credit_card");

  const { data: statements = [], isLoading } = useCreditCardStatements();
  const createMutation = useCreateCreditCardStatement();
  const payMutation = usePayCreditCardStatement();

  const [createOpen, setCreateOpen] = useState(false);
  const [payTarget, setPayTarget] = useState(null);
  const [form, setForm] = useState({
    account_id: creditCards[0]?.id ?? "",
    period_start: todayISODate(),
    period_end: todayISODate(),
    total_due: "",
    minimum_due: "0",
    due_date: todayISODate(),
  });
  const [payFromId, setPayFromId] = useState(cashAccounts[0]?.id ?? "");
  const [error, setError] = useState("");

  async function handleCreate(e) {
    e.preventDefault();
    setError("");
    if (!form.account_id || !form.total_due) {
      setError("Vui lòng chọn thẻ tín dụng và nhập tổng dư nợ sao kê.");
      return;
    }
    try {
      await createMutation.mutateAsync({
        account_id: form.account_id,
        period_start: form.period_start,
        period_end: form.period_end,
        total_due: String(form.total_due),
        minimum_due: String(form.minimum_due || "0"),
        due_date: form.due_date,
      });
      setCreateOpen(false);
    } catch (err) {
      setError(err?.message || "Không thể tạo kỳ sao kê.");
    }
  }

  async function handlePay(e) {
    e.preventDefault();
    if (!payTarget) return;
    setError("");
    try {
      await payMutation.mutateAsync({
        id: payTarget.id,
        data: {
          from_account_id: payFromId || null,
          amount: payFromId ? String(payTarget.total_due) : null,
        },
      });
      setPayTarget(null);
    } catch (err) {
      setError(err?.message || "Không thể thanh toán sao kê.");
    }
  }

  if (isLoading) return <Spinner label={isEn ? "Loading credit card statements…" : "Đang tải sao kê thẻ tín dụng…"} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-ink-muted">
          {isEn
            ? "Track statement periods, minimum due, and due dates for your credit cards."
            : "Theo dõi kỳ sao kê, số tiền tối thiểu và hạn thanh toán cho các thẻ tín dụng của bạn."}
        </p>
        <Button
          size="sm"
          onClick={() => {
            setError("");
            setForm((f) => ({ ...f, account_id: f.account_id || creditCards[0]?.id || "" }));
            setCreateOpen(true);
          }}
          disabled={creditCards.length === 0}
        >
          <Plus className="size-3.5" />
          <span>{isEn ? "Add statement" : "Thêm kỳ sao kê"}</span>
        </Button>
      </div>

      {statements.length === 0 ? (
        <EmptyState
          icon={<CreditCard className="size-6" />}
          title={isEn ? "No credit card statements yet" : "Chưa có kỳ sao kê thẻ tín dụng"}
          description={
            creditCards.length === 0
              ? isEn
                ? "Create a Credit Card wallet in Accounts first."
                : "Hãy tạo một ví loại Thẻ tín dụng ở mục Ví & thẻ trước."
              : isEn
                ? "Record statement cycles to track due dates and settle balances quickly."
                : "Ghi nhận kỳ sao kê để nhận nhắc hạn và thanh toán nhanh."
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {statements.map((st) => (
            <Card key={st.id} padding="sm" className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-ink-primary">
                    {st.account_name || (isEn ? "Credit Card" : "Thẻ tín dụng")}
                  </p>
                  <p className="font-technical text-[11px] text-ink-muted">
                    {isEn ? "Period" : "Kỳ"}: {formatDate(st.period_start)} → {formatDate(st.period_end)}
                  </p>
                </div>
                <Badge variant={st.is_paid ? "income" : "warning"} size="sm">
                  {st.is_paid
                    ? isEn
                      ? "Paid"
                      : "Đã thanh toán"
                    : isEn
                      ? `Due ${formatDate(st.due_date)}`
                      : `Hạn ${formatDate(st.due_date)}`}
                </Badge>
              </div>
              <div className="flex items-end justify-between border-t border-border-soft pt-2.5">
                <div>
                  <p className="text-[11px] text-ink-muted">
                    {isEn ? "Total due" : "Tổng phải trả"}
                  </p>
                  <p className="text-financial-value text-base text-expense">
                    {formatMoney(st.total_due, st.currency_code)}
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    {isEn ? "Minimum" : "Tối thiểu"}: {formatMoney(st.minimum_due, st.currency_code)}
                  </p>
                </div>
                {!st.is_paid && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setError("");
                      setPayFromId(cashAccounts[0]?.id ?? "");
                      setPayTarget(st);
                    }}
                  >
                    <CheckCircle2 className="size-3.5 text-brand" />
                    <span>{isEn ? "Pay" : "Thanh toán"}</span>
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {createOpen && (
        <Modal open onClose={() => setCreateOpen(false)} title="Thêm kỳ sao kê thẻ tín dụng">
          <form onSubmit={handleCreate} className="space-y-3.5">
            <FormError message={error} />
            <Select
              label="Thẻ tín dụng"
              value={form.account_id}
              onChange={(e) => setForm({ ...form, account_id: e.target.value })}
            >
              {creditCards.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.currency_code})
                </option>
              ))}
            </Select>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Từ ngày"
                type="date"
                value={form.period_start}
                onChange={(e) => setForm({ ...form, period_start: e.target.value })}
                containerClassName=""
              />
              <Input
                label="Đến ngày"
                type="date"
                value={form.period_end}
                onChange={(e) => setForm({ ...form, period_end: e.target.value })}
                containerClassName=""
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <MoneyInput
                label="Tổng dư nợ sao kê"
                value={form.total_due}
                onChange={(e) => setForm({ ...form, total_due: e.target.value })}
              />
              <MoneyInput
                label="Thanh toán tối thiểu"
                value={form.minimum_due}
                onChange={(e) => setForm({ ...form, minimum_due: e.target.value })}
              />
            </div>
            <Input
              label="Ngày đến hạn"
              type="date"
              value={form.due_date}
              onChange={(e) => setForm({ ...form, due_date: e.target.value })}
              containerClassName=""
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setCreateOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" loading={createMutation.isPending}>
                Lưu kỳ sao kê
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {payTarget && (
        <Modal
          open
          onClose={() => setPayTarget(null)}
          title={`Thanh toán sao kê: ${payTarget.account_name || "Thẻ"}`}
        >
          <form onSubmit={handlePay} className="space-y-4">
            <FormError message={error} />
            <p className="text-xs text-ink-secondary">
              Tổng sao kê:{" "}
              <strong className="font-technical text-ink-primary">
                {formatMoney(payTarget.total_due, payTarget.currency_code)}
              </strong>
            </p>
            <Select
              label="Chuyển tiền từ ví (bỏ trống nếu chỉ đánh dấu đã thanh toán)"
              value={payFromId}
              onChange={(e) => setPayFromId(e.target.value)}
            >
              <option value="">Chỉ đánh dấu đã trả (không tạo chuyển khoản)</option>
              {cashAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} — {formatMoney(a.current_balance, a.currency_code)}
                </option>
              ))}
            </Select>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setPayTarget(null)}>
                Hủy
              </Button>
              <Button type="submit" loading={payMutation.isPending}>
                Xác nhận thanh toán
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

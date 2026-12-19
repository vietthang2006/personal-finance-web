import { useState } from "react";
import { useAccounts } from "@/features/accounts";
import { todayISODate } from "@/features/transactions";
import {
  Button,
  FormError,
  Input,
  Modal,
  MoneyInput,
  SegmentedControl,
  Select,
} from "@/shared/components";
import { formatMoney } from "@/shared/lib/formatMoney";
import { useRecordHoldingTrade } from "../hooks";

export default function TradeModal({ holding, initialSide = "buy", onClose }) {
  const isTermDeposit = holding.asset_type === "term_deposit";
  const { data: accountsData } = useAccounts({ includeArchived: false });
  const accounts = (accountsData?.accounts ?? []).filter(
    (a) => !a.is_archived && a.kind !== "credit_card"
  );

  const mutation = useRecordHoldingTrade();
  const [side, setSide] = useState(isTermDeposit ? "settle" : initialSide);
  const [quantity, setQuantity] = useState(
    isTermDeposit ? String(holding.quantity) : "1"
  );
  const [unitPrice, setUnitPrice] = useState(
    String(holding.current_unit_price ?? holding.avg_cost ?? "0")
  );
  const [fee, setFee] = useState("0");
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [tradeDate, setTradeDate] = useState(todayISODate());
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (Number(quantity) <= 0) {
      setError("Số lượng phải lớn hơn 0.");
      return;
    }

    try {
      await mutation.mutateAsync({
        id: holding.id,
        data: {
          side,
          quantity: String(quantity),
          unit_price: String(unitPrice || "0"),
          fee: String(fee || "0"),
          trade_date: tradeDate || undefined,
          settlement_account_id: accountId || null,
          note: note.trim() || null,
        },
      });
      onClose();
    } catch (err) {
      setError(err?.message || "Không thể ghi nhận giao dịch đầu tư.");
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={isTermDeposit ? `Tất toán sổ: ${holding.name}` : `Giao dịch: ${holding.name}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormError message={error} />

        {!isTermDeposit && (
          <SegmentedControl
            size="sm"
            ariaLabel="Loại lệnh"
            value={side}
            onChange={setSide}
            options={[
              { value: "buy", label: "Mua thêm (tính lại WAC)" },
              { value: "sell", label: "Bán (chốt lời/lỗ)" },
            ]}
          />
        )}

        <div className="rounded-[10px] border border-border-soft bg-surface-2 px-3.5 py-2.5 text-xs text-ink-secondary">
          Đang nắm giữ:{" "}
          <strong className="font-technical text-ink-primary">
            {holding.quantity} {holding.unit}
          </strong>{" "}
          · Giá vốn TB:{" "}
          <strong className="font-technical text-ink-primary">
            {formatMoney(holding.avg_cost, holding.currency_code)}
          </strong>
          {isTermDeposit && Number(holding.accrued_interest) > 0 && (
            <span className="block mt-1 text-income">
              Lãi dự thu hiện tại: +{formatMoney(holding.accrued_interest, holding.currency_code)} (khi tất toán, gốc về ví và lãi tự hạch toán vào Thu nhập).
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {!isTermDeposit && (
            <Input
              label={`Số lượng (${holding.unit})`}
              type="number"
              step="any"
              min="0.0001"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              containerClassName=""
              required
            />
          )}
          <MoneyInput
            label={isTermDeposit ? "Tổng tiền thực nhận (gốc + lãi)" : "Giá thực hiện / đơn vị"}
            value={unitPrice}
            onChange={(e) => setUnitPrice(e.target.value)}
            currency={holding.currency_code}
            required
          />
          {!isTermDeposit && (
            <MoneyInput
              label="Phí giao dịch"
              value={fee}
              onChange={(e) => setFee(e.target.value)}
              currency={holding.currency_code}
            />
          )}
          <Input
            label="Ngày giao dịch"
            type="date"
            value={tradeDate}
            onChange={(e) => setTradeDate(e.target.value)}
            containerClassName=""
          />
        </div>

        <Select
          label={side === "buy" ? "Ví trích tiền (tùy chọn)" : "Ví nhận tiền về (tùy chọn)"}
          value={accountId}
          onChange={(e) => setAccountId(e.target.value)}
        >
          <option value="">Không liên kết ví</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} — {formatMoney(a.current_balance, a.currency_code)}
            </option>
          ))}
        </Select>

        <Input
          label="Ghi chú"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          containerClassName=""
        />

        <div className="flex justify-end gap-2 border-t border-border-soft pt-3">
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Hủy
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            {isTermDeposit ? "Xác nhận tất toán" : side === "buy" ? "Ghi nhận mua thêm" : "Ghi nhận bán"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

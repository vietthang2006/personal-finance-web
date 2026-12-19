import { useMemo, useState } from "react";
import { useAccounts } from "@/features/accounts";
import { todayISODate } from "@/features/transactions";
import { useI18n } from "@/shared/i18n/i18nContext";
import {
  Button,
  FormError,
  Input,
  Modal,
  MoneyInput,
  SegmentedControl,
  Select,
} from "@/shared/components";
import { useCreateHolding, useMarketCatalog } from "../hooks";

export default function HoldingFormModal({ onClose, initialCatalogItem = null }) {
  const { lang } = useI18n();
  const isEn = lang === "en";
  const { data: accountsData } = useAccounts({ includeArchived: false });
  const accounts = (accountsData?.accounts ?? []).filter(
    (a) => !a.is_archived && a.kind !== "credit_card"
  );
  const { data: catalog = [] } = useMarketCatalog();
  const createMutation = useCreateHolding();

  const initialAssetType = initialCatalogItem
    ? initialCatalogItem.asset_class === "bank_rate"
      ? "term_deposit"
      : initialCatalogItem.asset_class
    : "gold";

  const [assetType, setAssetType] = useState(initialAssetType);
  const [catalogSymbol, setCatalogSymbol] = useState(initialCatalogItem?.symbol || "");
  const [name, setName] = useState(initialCatalogItem?.name || "");
  const [quantity, setQuantity] = useState("1");
  const [unitCost, setUnitCost] = useState(
    initialCatalogItem && initialCatalogItem.asset_class !== "bank_rate"
      ? String(initialCatalogItem.sell_price ?? initialCatalogItem.buy_price ?? "")
      : ""
  );
  const [fee, setFee] = useState("0");
  const [interestRate, setInterestRate] = useState(
    initialCatalogItem?.asset_class === "bank_rate"
      ? String(initialCatalogItem.annual_rate ?? "5.0")
      : "5.0"
  );
  const [termMonths, setTermMonths] = useState(
    initialCatalogItem?.asset_class === "bank_rate"
      ? String(initialCatalogItem.term_months ?? "12")
      : "12"
  );
  const [bankName, setBankName] = useState(
    initialCatalogItem?.asset_class === "bank_rate" ? initialCatalogItem.name : ""
  );
  const [startDate, setStartDate] = useState(todayISODate());
  const [deductFromAccount, setDeductFromAccount] = useState(false);
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const matchingCatalog = useMemo(() => {
    const mapClass = assetType === "term_deposit" ? "bank_rate" : assetType;
    return catalog.filter((c) => c.asset_class === mapClass);
  }, [catalog, assetType]);

  function handleSelectCatalog(sym) {
    setCatalogSymbol(sym);
    const found = catalog.find((c) => c.symbol === sym);
    if (!found) return;
    setName(found.name);
    if (found.asset_class === "bank_rate") {
      setInterestRate(String(found.annual_rate ?? "5.0"));
      setTermMonths(String(found.term_months ?? "12"));
      setBankName(found.name);
    } else if (found.sell_price || found.buy_price) {
      setUnitCost(String(found.sell_price ?? found.buy_price));
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    const qty = assetType === "term_deposit" ? "1" : String(quantity || "0");
    if (Number(qty) <= 0 || Number(unitCost) <= 0) {
      setError(
        isEn
          ? "Please enter quantity and unit cost/principal greater than 0."
          : "Vui lòng nhập số lượng và đơn giá/số tiền gốc lớn hơn 0."
      );
      return;
    }
    if (!catalogSymbol && !name.trim()) {
      setError(
        isEn
          ? "Please select a market symbol or enter an asset name."
          : "Vui lòng chọn mã tham chiếu hoặc nhập tên tài sản."
      );
      return;
    }
    if (deductFromAccount && !accountId) {
      setError(
        isEn
          ? "Please select a funding wallet."
          : "Vui lòng chọn ví trích tiền mua."
      );
      return;
    }

    try {
      await createMutation.mutateAsync({
        asset_type: assetType,
        catalog_symbol: catalogSymbol || null,
        name: name.trim() || null,
        currency_code: "VND",
        quantity: qty,
        unit_cost: String(unitCost),
        fee: String(fee || "0"),
        interest_rate: assetType === "term_deposit" ? String(interestRate || "0") : null,
        term_months: assetType === "term_deposit" && termMonths ? Number(termMonths) : null,
        start_date: assetType === "term_deposit" ? startDate : null,
        bank_name: assetType === "term_deposit" && bankName.trim() ? bankName.trim() : null,
        deduct_from_account: deductFromAccount,
        account_id: deductFromAccount ? accountId : null,
        trade_date: startDate,
        note: note.trim() || null,
      });
      onClose();
    } catch (err) {
      setError(
        err?.message ||
          (isEn
            ? "Could not add investment asset."
            : "Không thể thêm tài sản đầu tư.")
      );
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={isEn ? "Add asset & investment" : "Thêm tài sản & khoản đầu tư"}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormError message={error} />

        <SegmentedControl
          size="sm"
          ariaLabel={isEn ? "Asset type" : "Loại tài sản"}
          value={assetType}
          onChange={(next) => {
            setAssetType(next);
            setCatalogSymbol("");
            setName("");
            setUnitCost("");
          }}
          options={[
            { value: "gold", label: isEn ? "Gold" : "Vàng" },
            { value: "stock", label: isEn ? "Stock" : "Cổ phiếu" },
            { value: "fund", label: isEn ? "Fund / ETF" : "Quỹ / ETF" },
            { value: "term_deposit", label: isEn ? "Term deposit" : "Sổ tiết kiệm" },
          ]}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label={isEn ? "VN Market symbol (optional)" : "Chọn mã thị trường VN (tùy chọn)"}
            value={catalogSymbol}
            onChange={(e) => handleSelectCatalog(e.target.value)}
          >
            <option value="">{isEn ? "-- Manual entry --" : "-- Nhập thủ công --"}</option>
            {matchingCatalog.map((item) => (
              <option key={item.symbol} value={item.symbol}>
                {item.symbol} — {item.name}
              </option>
            ))}
          </Select>

          <Input
            label={isEn ? "Asset name" : "Tên tài sản"}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={
              assetType === "term_deposit"
                ? isEn ? "e.g. TCB 12M Deposit" : "VD: Sổ tiết kiệm TCB 12 tháng"
                : isEn ? "e.g. 9999 Gold / FPT" : "VD: Vàng nhẫn 9999 / Cổ phiếu FPT"
            }
            containerClassName=""
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {assetType !== "term_deposit" && (
            <Input
              label={
                assetType === "gold"
                  ? isEn ? "Quantity (chỉ)" : "Số lượng (chỉ)"
                  : isEn ? "Quantity (shares/units)" : "Số lượng (CP / CCQ)"
              }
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
            label={
              assetType === "term_deposit"
                ? isEn ? "Principal amount (VND)" : "Số tiền gửi gốc (VND)"
                : isEn ? "Unit cost (VND)" : "Giá mua / đơn vị (VND)"
            }
            value={unitCost}
            onChange={(e) => setUnitCost(e.target.value)}
            currency="VND"
            required
          />
          {assetType !== "term_deposit" ? (
            <MoneyInput
              label={isEn ? "Fee (VND)" : "Phí giao dịch (VND)"}
              value={fee}
              onChange={(e) => setFee(e.target.value)}
              currency="VND"
            />
          ) : (
            <Input
              label={isEn ? "Interest rate (%/yr)" : "Lãi suất (%/năm)"}
              type="number"
              step="0.1"
              min="0"
              value={interestRate}
              onChange={(e) => setInterestRate(e.target.value)}
              containerClassName=""
            />
          )}
        </div>

        {assetType === "term_deposit" ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              label={isEn ? "Term (months)" : "Kỳ hạn (tháng)"}
              type="number"
              min="1"
              value={termMonths}
              onChange={(e) => setTermMonths(e.target.value)}
              containerClassName=""
            />
            <Input
              label={isEn ? "Deposit date" : "Ngày gửi"}
              type="date"
              max={todayISODate()}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              containerClassName=""
              required
            />
            <Input
              label={isEn ? "Bank" : "Ngân hàng"}
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder={isEn ? "e.g. Techcombank" : "VD: Techcombank"}
              containerClassName=""
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label={isEn ? "Purchase date" : "Ngày mua"}
              type="date"
              max={todayISODate()}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              containerClassName=""
              required
            />
          </div>
        )}

        <div className="rounded-[12px] border border-border bg-surface-2 p-3.5 space-y-2.5">
          <label className="flex cursor-pointer items-start gap-2.5 text-xs">
            <input
              type="checkbox"
              checked={deductFromAccount}
              onChange={(e) => setDeductFromAccount(e.target.checked)}
              className="mt-0.5 size-4 rounded border-border accent-brand"
            />
            <span>
              <strong className="block text-[13px] font-semibold text-ink-primary">
                {isEn
                  ? "Deduct directly from wallet (excluded from spending budget)"
                  : "Trích tiền trực tiếp từ ví hiện tại (không trừ Ngân sách chi tiêu)"}
              </strong>
              <span className="text-ink-muted">
                {isEn
                  ? "Uncheck if you already owned this asset before using FINP."
                  : "Bỏ chọn nếu đây là tài sản bạn đã sở hữu từ trước khi dùng FINP."}
              </span>
            </span>
          </label>

          {deductFromAccount && (
            <Select
              label={isEn ? "Funding wallet" : "Ví trích tiền"}
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.currency_code})
                </option>
              ))}
            </Select>
          )}
        </div>

        <Input
          label={isEn ? "Note" : "Ghi chú"}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={isEn ? "Optional note…" : "Ghi chú tùy chọn…"}
          containerClassName=""
        />

        <div className="flex justify-end gap-2 border-t border-border-soft pt-3">
          <Button variant="secondary" onClick={onClose} disabled={createMutation.isPending}>
            {isEn ? "Cancel" : "Hủy"}
          </Button>
          <Button type="submit" loading={createMutation.isPending}>
            {isEn ? "Save asset" : "Lưu tài sản"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

import { toISODate } from "@/shared/lib/formatDate";

const SCALE = 100n;
const RATE_SCALE = 100_000_000n; // 10^8 khớp RATE_PRECISION Backend

/**
 * Chuyển chuỗi decimal ("0.00004000") sang BigInt scale 10^8 để nhân tỷ giá không sai số.
 */
export function decimalToRateScaled(value) {
  if (value === null || value === undefined || value === "") return null;
  const raw = String(value).trim();
  const match = /^(\d+)(?:\.(\d+))?$/.exec(raw);
  if (!match) return null;

  const whole = BigInt(match[1]);
  const fracRaw = (match[2] ?? "").padEnd(8, "0").slice(0, 8);
  const frac = BigInt(fracRaw);
  const scaled = whole * RATE_SCALE + frac;
  return scaled > 0n ? scaled : null;
}

/**
 * Quy đổi số tiền sang đơn vị xu (x100) của baseCurrency.
 * Trả về null nếu khác tiền tệ nhưng chưa có tỷ giá trong rateByCurrency.
 */
export function convertAmountToBaseCents(
  amount,
  txCurrency,
  baseCurrency,
  rateByCurrency
) {
  const cents = decimalToCents(amount);
  if (cents === null) return null;
  if (!txCurrency || txCurrency === baseCurrency) return cents;

  const rateRaw =
    rateByCurrency instanceof Map
      ? rateByCurrency.get(txCurrency)
      : rateByCurrency?.[txCurrency];
  const rateScaled = decimalToRateScaled(rateRaw);
  if (rateScaled === null) return null;

  const isNegative = cents < 0n;
  const absCents = isNegative ? -cents : cents;
  const convertedAbs = (absCents * rateScaled + RATE_SCALE / 2n) / RATE_SCALE;
  return isNegative ? -convertedAbs : convertedAbs;
}

/**
 * Chuyển chuỗi decimal từ backend ("18500000.00", "-250000.5") sang BigInt đơn vị xu (x100)
 * để cộng trừ chính xác tuyệt đối, tránh sai số dấu phẩy động của JavaScript.
 */
export function decimalToCents(value) {
  if (value === null || value === undefined || value === "") return null;
  const raw = String(value).trim();
  const match = /^([+-])?(\d+)(?:\.(\d+))?$/.exec(raw);
  if (!match) return null;

  const sign = match[1] === "-" ? -1n : 1n;
  const whole = BigInt(match[2]);
  const fracRaw = (match[3] ?? "").padEnd(3, "0");
  const fracTwo = BigInt(fracRaw.slice(0, 2));
  const thirdDigit = Number(fracRaw[2] ?? "0");
  const roundedFrac = thirdDigit >= 5 ? fracTwo + 1n : fracTwo;

  return sign * (whole * SCALE + roundedFrac);
}

/**
 * Chuyển BigInt đơn vị xu (x100) về lại chuỗi decimal chuẩn ("18500000.00") cho formatMoney.
 */
export function centsToDecimalString(cents) {
  if (typeof cents !== "bigint") return "0.00";
  const isNegative = cents < 0n;
  const abs = isNegative ? -cents : cents;
  const whole = abs / SCALE;
  const frac = String(abs % SCALE).padStart(2, "0");
  return `${isNegative ? "-" : ""}${whole.toString()}.${frac}`;
}

/**
 * Lấy khoảng ngày đầu tháng đến hiện tại theo giờ máy người dùng.
 */
export function getCurrentMonthWindow(now = new Date()) {
  const year = now.getFullYear();
  const monthIndex = now.getMonth();
  const startOfMonth = new Date(year, monthIndex, 1);
  const startISO = toISODate(startOfMonth);
  const endISO = toISODate(now);
  const mm = String(monthIndex + 1).padStart(2, "0");

  return {
    startISO,
    endISO,
    monthLabel: `Tháng ${mm}/${year}`,
    rangeLabel: `01/${mm} – ${String(now.getDate()).padStart(2, "0")}/${mm}/${year}`,
  };
}

/**
 * Cộng dòng tiền thu/chi trong kỳ theo baseCurrency, hỗ trợ quy đổi ngoại tệ qua rateByCurrency.
 */
export function aggregateCashflowByCurrency(
  transactions,
  accountById,
  baseCurrency,
  rateByCurrency = null
) {
  let incomeCents = 0n;
  let expenseCents = 0n;
  let includedCount = 0;
  let convertedCount = 0;
  let skippedUnknownAccountCount = 0;
  let foreignCurrencyCount = 0;
  const foreignCurrencies = new Set();
  const convertedCurrencies = new Set();

  for (let i = 0; i < transactions.length; i += 1) {
    const tx = transactions[i];
    const account = accountById.get(tx.account_id);

    if (!account) {
      skippedUnknownAccountCount += 1;
      continue;
    }

    const cents = convertAmountToBaseCents(
      tx.amount,
      account.currency_code,
      baseCurrency,
      rateByCurrency
    );

    if (cents === null) {
      if (account.currency_code !== baseCurrency) {
        foreignCurrencyCount += 1;
        foreignCurrencies.add(account.currency_code);
      }
      continue;
    }
    if (cents < 0n) continue;

    if (account.currency_code !== baseCurrency) {
      convertedCount += 1;
      convertedCurrencies.add(account.currency_code);
    }

    if (tx.kind === "income") {
      incomeCents += cents;
      includedCount += 1;
    } else if (tx.kind === "expense") {
      expenseCents += cents;
      includedCount += 1;
    }
  }

  const netCents = incomeCents - expenseCents;
  const absNetCents = netCents < 0n ? -netCents : netCents;

  return {
    incomeDecimal: centsToDecimalString(incomeCents),
    expenseDecimal: centsToDecimalString(expenseCents),
    netDecimal: centsToDecimalString(netCents),
    absNetDecimal: centsToDecimalString(absNetCents),
    netSign: netCents > 0n ? 1 : netCents < 0n ? -1 : 0,
    includedCount,
    convertedCount,
    convertedCurrencies: Array.from(convertedCurrencies),
    foreignCurrencyCount,
    foreignCurrencies: Array.from(foreignCurrencies),
    skippedUnknownAccountCount,
  };
}

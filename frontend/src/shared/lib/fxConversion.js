import { useQuery } from "@tanstack/react-query";
import { getLatestExchangeRate } from "@/features/accounts/api";
import { centsToDecimalString, convertAmountToBaseCents } from "@/features/dashboard/decimalMath";

export const BASE_ENTITY_CURRENCY = "VND";

/**
 * Quy đổi chuỗi decimal từ originalCurrency sang targetCurrency bằng BigInt (scale 10^8).
 * Trả về chuỗi decimal ("199.20") nếu quy đổi được, hoặc null nếu thiếu tỷ giá.
 */
export function convertAmountDecimal(amount, originalCurrency, targetCurrency, rate) {
  if (amount === null || amount === undefined || amount === "") return null;
  if (!originalCurrency || !targetCurrency || originalCurrency === targetCurrency) {
    return String(amount);
  }
  if (rate === null || rate === undefined || rate === "") return null;
  const convertedCents = convertAmountToBaseCents(
    amount,
    originalCurrency,
    targetCurrency,
    { [originalCurrency]: rate }
  );
  if (convertedCents === null) return null;
  return centsToDecimalString(convertedCents);
}

/**
 * Hook lấy tỷ giá mới nhất (VCB) để quy đổi từ originalCurrency (mặc định VND trong DB)
 * sang targetCurrency (default_currency của user).
 */
export function useEntityFxRate(targetCurrency, originalCurrency = BASE_ENTITY_CURRENCY) {
  const needsConversion = Boolean(
    originalCurrency && targetCurrency && originalCurrency !== targetCurrency
  );

  const query = useQuery({
    queryKey: [
      "accounts",
      "fx",
      {
        baseCurrency: originalCurrency,
        targetCurrency,
        rateType: "transfer_buy",
        source: "VCB",
      },
    ],
    queryFn: () =>
      getLatestExchangeRate({
        baseCurrency: originalCurrency,
        targetCurrency,
        rateType: "transfer_buy",
        source: "VCB",
      }),
    enabled: needsConversion,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  return {
    originalCurrency,
    targetCurrency: targetCurrency || originalCurrency,
    needsConversion,
    rate: needsConversion ? (query.data?.rate ?? null) : "1",
    isLoading: needsConversion && query.isLoading,
  };
}

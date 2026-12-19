const SCALE = 100n;

/**
 * Convert decimal string ("18500000.00", "-250000.5") to BigInt cents (x100)
 * for exact monetary addition/subtraction without JS floating-point drift.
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
 * Convert BigInt cents (x100) back to standard decimal string ("18500000.00").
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
 * Safely sum an array of decimal strings using BigInt cents.
 */
export function sumDecimals(values) {
  let total = 0n;
  for (let i = 0; i < values.length; i += 1) {
    const c = decimalToCents(values[i]);
    if (c !== null) total += c;
  }
  return centsToDecimalString(total);
}

/**
 * Compute integer/1-decimal percentage from two decimal strings (current / target * 100).
 */
export function decimalPercent(numerator, denominator) {
  const num = decimalToCents(numerator);
  const den = decimalToCents(denominator);
  if (num === null || den === null || den <= 0n) return 0;
  const scaled = (num * 1000n) / den;
  return Math.max(0, Number(scaled) / 10);
}

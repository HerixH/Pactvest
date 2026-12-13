const SCALE = 10_000_000n;

export const XLM_RESERVE = SCALE;

export function xlmUnits(input: string): bigint {
  const trimmed = input.trim();
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return 0n;
  const [whole, fraction = ""] = trimmed.split(".");
  return BigInt(whole) * SCALE + BigInt((fraction + "0000000").slice(0, 7));
}

export function parseXlm(input: string): bigint {
  const trimmed = input.trim();
  if (!/^\d+(\.\d{1,7})?$/.test(trimmed)) {
    throw new Error("Enter an XLM amount with up to 7 decimals");
  }
  const amount = xlmUnits(trimmed);
  if (amount <= 0n) throw new Error("Amount must be greater than zero");
  return amount;
}

export function formatXlm(amount: bigint): string {
  const negative = amount < 0n;
  const value = negative ? -amount : amount;
  const whole = value / SCALE;
  const fraction = (value % SCALE).toString().padStart(7, "0").replace(/0+$/, "");
  const text = fraction ? `${whole.toString()}.${fraction}` : whole.toString();
  return negative ? `-${text}` : text;
}

/** Parse a decimal currency input without binary floating point arithmetic. */
export function minorUnits(value: string): number {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match)
    throw Error("Enter a nonnegative amount with at most two decimal places");
  const n = BigInt(match[1]) * 100n + BigInt((match[2] ?? "").padEnd(2, "0"));
  if (n > BigInt(Number.MAX_SAFE_INTEGER)) throw Error("Amount is too large");
  return Number(n);
}
export function formatMinor(n: number): string {
  if (!Number.isSafeInteger(n)) throw Error("Invalid amount");
  const sign = n < 0 ? "-" : "";
  const v = BigInt(Math.abs(n));
  return (
    sign + (v / 100n).toString() + "." + (v % 100n).toString().padStart(2, "0")
  );
}

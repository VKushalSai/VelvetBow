// All amounts are integer paise. ₹1 = 100 paise.
export function rupees(paise: number): string {
  const r = paise / 100;
  return "₹" + r.toLocaleString("en-IN", { maximumFractionDigits: r % 1 ? 2 : 0 });
}
export function toPaise(rupeesInput: string | number): number {
  const n = typeof rupeesInput === "number" ? rupeesInput : parseFloat(String(rupeesInput).replace(/[₹,\s]/g, ""));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 100);
}

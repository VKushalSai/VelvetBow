// Normalise to E.164. Ten-digit numbers are taken as Indian mobiles.
export function normalisePhone(input: string): string | null {
  const raw = input.replace(/[\s\-().]/g, "");
  if (/^[6-9]\d{9}$/.test(raw)) return "+91" + raw;
  if (/^0[6-9]\d{9}$/.test(raw)) return "+91" + raw.slice(1);
  if (/^91[6-9]\d{9}$/.test(raw)) return "+" + raw;
  if (/^\+[1-9]\d{7,14}$/.test(raw)) return raw;
  return null;
}

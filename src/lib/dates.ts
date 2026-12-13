// The business runs on India time, whatever the visitor's clock says.
const TZ = "Asia/Kolkata";

export function todayIST(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date()); // YYYY-MM-DD
}
export function addDays(isoDate: string, days: number): string {
  const d = new Date(isoDate + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(toIso + "T00:00:00Z") - Date.parse(fromIso + "T00:00:00Z")) / 86400000);
}
export function prettyDate(isoDate: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }): string {
  return new Date(isoDate + "T00:00:00Z").toLocaleDateString("en-IN", { ...opts, timeZone: "UTC" });
}
export function prettyDateTime(ts: string): string {
  return new Date(ts).toLocaleString("en-IN", { timeZone: TZ, day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}
export function hoursLeft(ts: string): number {
  return Math.max(0, Math.floor((Date.parse(ts) - Date.now()) / 3600000));
}

// What the owner sees: VB-1001-Shreyas. Customers keep seeing plain VB-1001.
export function adminRef(ref: string, customerName: string | null | undefined): string {
  const first = (customerName ?? "").trim().split(/\s+/)[0]?.replace(/[^\p{L}\p{N}]/gu, "") ?? "";
  return first ? `${ref}-${first.charAt(0).toUpperCase()}${first.slice(1)}` : ref;
}

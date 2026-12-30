import { adminDb } from "@/lib/supabase/admin";

// How many orders are in each state, for the tabs and the summary tiles.
export async function orderCounts() {
  const { data } = await adminDb().from("orders").select("status");
  const c: Record<string, number> = {};
  (data ?? []).forEach((r) => { c[r.status as string] = (c[r.status as string] ?? 0) + 1; });
  const n = (k: string) => c[k] ?? 0;
  return {
    accepted: n("accepted"), prepping: n("prepping"), arranging: n("arranging"), shipping: n("shipping"),
    delivered: n("delivered"), cancelled: n("cancelled"), declined: n("declined"), expired: n("expired"),
    active: n("accepted") + n("prepping") + n("arranging") + n("shipping"),
    past: n("delivered") + n("cancelled") + n("declined") + n("expired"),
  };
}

import { adminDb } from "@/lib/supabase/admin";
import { Title } from "../ui";
import { ShoppingList } from "./ShoppingList";

export default async function Shopping() {
  const db = adminDb();
  const { data: lines } = await db.from("shopping_lines")
    .select("id, label, category, qty, unit, bought, sort, order_id, orders(ref, delivery_date, status)")
    .eq("removed", false).order("sort").order("id");
  const ids = (lines ?? []).map((l) => l.id);
  const { data: spent } = ids.length ? await db.from("expenses").select("shopping_line_id, amount_paise").in("shopping_line_id", ids) : { data: [] };
  const spentBy = new Map((spent ?? []).map((e) => [e.shopping_line_id as number, e.amount_paise as number]));
  // Hide bought lines from delivered or cancelled orders; keep the list about what's coming up.
  const rows = ((lines ?? []) as unknown as { id: number; label: string; category: string; qty: number; unit: string | null; bought: boolean; order_id: number | null; orders: { ref: string; delivery_date: string; status: string } | null }[])
    .filter((l) => !(l.bought && l.orders && ["delivered", "cancelled"].includes(l.orders.status)));
  return (
    <>
      <Title sub="Filled automatically when an order is paid and prepping starts, baskets first. Change anything, tick it off as you buy, and log what you spent.">Shopping list</Title>
      <ShoppingList lines={rows.map((l) => ({ id: l.id, label: l.label, category: l.category, qty: Number(l.qty), unit: l.unit ?? "", bought: l.bought, ref: l.orders?.ref ?? null, spent: (spentBy.get(l.id) ?? 0) / 100 }))} />
    </>
  );
}

import { adminDb } from "@/lib/supabase/admin";
import { prettyDate, todayIST, daysBetween } from "@/lib/dates";
import { adminRef } from "@/lib/ref";
import { Title } from "../ui";
import { ShoppingList, type Line, type OrderGroup } from "./ShoppingList";

const LIVE = ["accepted", "prepping", "arranging", "shipping"];

export default async function Shopping() {
  const db = adminDb();
  const { data: lines } = await db.from("shopping_lines")
    .select("id, label, qty, bought, sort, order_id, orders(ref, delivery_date, status, recipient_name, customers(name), presets(name), basket_sizes(name))")
    .eq("removed", false).order("sort").order("id");
  type Raw = { id: number; label: string; qty: number; bought: boolean; order_id: number | null;
    orders: { ref: string; delivery_date: string; status: string; recipient_name: string; customers: { name: string }; presets: { name: string } | null; basket_sizes: { name: string } } | null };
  const raw = (lines ?? []) as unknown as Raw[];
  const ids = raw.map((l) => l.id);
  const { data: spent } = ids.length ? await db.from("expenses").select("shopping_line_id, amount_paise").in("shopping_line_id", ids) : { data: [] };
  const spentBy = new Map((spent ?? []).map((e) => [e.shopping_line_id as number, e.amount_paise as number]));
  const today = todayIST();

  const groups = new Map<number | "extra", OrderGroup>();
  for (const l of raw) {
    const key = l.order_id ?? "extra";
    if (!groups.has(key)) {
      const o = l.orders;
      groups.set(key, o ? {
        key: String(l.order_id), orderId: l.order_id, live: LIVE.includes(o.status), status: o.status,
        title: adminRef(o.ref, o.customers.name), sub: `${o.presets?.name ?? "Build your own"} · ${o.basket_sizes.name}`,
        due: `${prettyDate(o.delivery_date)}`, daysAway: daysBetween(today, o.delivery_date), dueIso: o.delivery_date, lines: [],
      } : { key: "extra", orderId: null, live: true, status: "extra", title: "Not for a specific order", sub: "Things you add yourself, like ribbon or tape", due: "", daysAway: 999, dueIso: "9999", lines: [] });
    }
    const line: Line = { id: l.id, label: l.label, qty: Number(l.qty), bought: l.bought, spent: (spentBy.get(l.id) ?? 0) / 100 };
    groups.get(key)!.lines.push(line);
  }
  const all = [...groups.values()];
  const live = all.filter((g) => g.live && g.orderId !== null).sort((a, b) => a.dueIso.localeCompare(b.dueIso));
  const past = all.filter((g) => !g.live).sort((a, b) => b.dueIso.localeCompare(a.dueIso)).slice(0, 12);
  const extra = groups.get("extra") ?? { key: "extra", orderId: null, live: true, status: "extra", title: "Not for a specific order", sub: "Things you add yourself, like ribbon or tape", due: "", daysAway: 999, dueIso: "9999", lines: [] };
  return (
    <>
      <Title sub="One card per order. Tap the circle when you have bought something, then enter how many and what it cost. That cost goes into your monthly numbers automatically.">Shopping list</Title>
      <ShoppingList live={live} past={past} extra={extra} />
    </>
  );
}

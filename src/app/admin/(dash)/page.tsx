import { adminDb } from "@/lib/supabase/admin";
import { rupees } from "@/lib/money";
import { hoursLeft, prettyDate } from "@/lib/dates";
import { Title } from "./ui";
import { RequestCard } from "./RequestCard";
import { adminRef } from "@/lib/ref";

export default async function Requests() {
  const db = adminDb();
  const { data } = await db.from("orders")
    .select("id, ref, delivery_date, delivery_slot, recipient_name, pincode, card_message, customer_note, call_requested, total_paise, respond_by, customer_id, customers(name, phone), basket_sizes(name), presets(name), order_items(item_name, qty)")
    .eq("status", "requested").order("respond_by");
  const rows = (data ?? []) as unknown as {
    id: number; ref: string; delivery_date: string; delivery_slot: string | null; recipient_name: string; pincode: string;
    card_message: string | null; customer_note: string | null; call_requested: boolean; total_paise: number; respond_by: string; customer_id: string;
    customers: { name: string; phone: string }; basket_sizes: { name: string }; presets: { name: string } | null; order_items: { item_name: string; qty: number }[];
  }[];
  const ids = [...new Set(rows.map((r) => r.customer_id))];
  const { data: credit } = ids.length ? await db.from("customer_credit").select("customer_id, balance_paise").in("customer_id", ids) : { data: [] };
  const creditBy = new Map((credit ?? []).map((c) => [c.customer_id as string, c.balance_paise as number]));

  return (
    <>
      <Title sub="Nothing has been charged. Accepting sends a payment link, due when prepping starts. Requests you don't answer in time are declined automatically.">New requests</Title>
      {rows.length === 0 && <p className="rounded-2xl bg-white p-6 text-muted">You&apos;re all caught up.</p>}
      <div className="flex flex-col gap-4">
        {rows.map((r) => (
          <RequestCard key={r.id} r={{
            id: r.id, ref: adminRef(r.ref, r.customers.name), title: `${r.presets?.name ?? "Build your own"} · ${r.basket_sizes.name}`,
            who: `${r.customers.name} for ${r.recipient_name}`, phone: r.customers.phone,
            date: `${prettyDate(r.delivery_date)}${r.delivery_slot ? ", " + r.delivery_slot : ""} · ${r.pincode}`,
            total: rupees(r.total_paise), hours: hoursLeft(r.respond_by), note: r.customer_note, card: r.card_message, call: r.call_requested,
            items: r.order_items.map((i) => `${i.item_name}${i.qty > 1 ? " × " + i.qty : ""}`),
            credit: creditBy.get(r.customer_id) ?? 0, creditLabel: rupees(creditBy.get(r.customer_id) ?? 0),
          }} />
        ))}
      </div>
    </>
  );
}

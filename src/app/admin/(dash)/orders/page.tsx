import { adminDb } from "@/lib/supabase/admin";
import { rupees } from "@/lib/money";
import { prettyDate, todayIST, daysBetween } from "@/lib/dates";
import { Title } from "../ui";
import { OrderCard } from "./OrderCard";
import { OrdersTabs } from "./OrdersTabs";
import { orderCounts } from "./counts";
import { adminRef } from "@/lib/ref";
import { testPaymentsAllowed } from "@/lib/razorpay";

export default async function Orders() {
  const [counts, { data }] = await Promise.all([orderCounts(), adminDb().from("orders")
    .select("id, ref, status, is_rush, source, delivery_date, delivery_slot, recipient_name, recipient_phone, address_line, pincode, card_message, customer_note, owner_note, total_paise, paid_at, pay_by, payment_link_url, customers(name, phone), basket_sizes(name), presets(name), order_items(item_name, qty), order_changes(id, request_text, status, extra_paise, created_at)")
    .in("status", ["accepted", "prepping", "arranging", "shipping"]).order("delivery_date")]);
  const rows = (data ?? []) as unknown as {
    id: number; ref: string; status: string; is_rush: boolean; source: string; delivery_date: string; delivery_slot: string | null;
    recipient_name: string; recipient_phone: string | null; address_line: string; pincode: string; card_message: string | null;
    customer_note: string | null; owner_note: string | null; total_paise: number; paid_at: string | null; pay_by: string | null; payment_link_url: string | null;
    customers: { name: string; phone: string }; basket_sizes: { name: string }; presets: { name: string } | null;
    order_items: { item_name: string; qty: number }[]; order_changes: { id: number; request_text: string; status: string; extra_paise: number }[];
  }[];
  const today = todayIST();
  return (
    <>
      <Title sub="Orders you have accepted and are still working on. Finished ones move to History.">Orders</Title>
      <OrdersTabs on="now" active={counts.active} past={counts.past} />
      <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {([["Waiting to pay", counts.accepted], ["Prepping", counts.prepping], ["Arranging", counts.arranging], ["On the way", counts.shipping]] as const).map(([k, n]) => (
          <div key={k} className={`rounded-2xl p-3 ${n > 0 ? "bg-plum text-white" : "bg-[#ECE8EC] text-muted"}`}>
            <p className="font-display text-[30px] leading-none">{n}</p>
            <p className="mt-1 text-[13px]">{k}</p>
          </div>
        ))}
      </div>
      {rows.length === 0 && <p className="rounded-2xl bg-[#ECE8EC] p-6 text-muted">Nothing in progress right now. When you accept a request it shows up here, bright, so it is easy to spot.</p>}
      <div className="flex flex-col gap-4">
        {rows.map((o) => {
          const days = daysBetween(today, o.delivery_date);
          return (
            <OrderCard key={o.id} o={{
              id: o.id, ref: adminRef(o.ref, o.customers.name), status: o.status, rush: o.is_rush, phoneOrder: o.source !== "web",
              title: `${o.presets?.name ?? "Build your own"} · ${o.basket_sizes.name}`,
              who: `${o.customers.name} for ${o.recipient_name}`, customerPhone: o.customers.phone, recipientPhone: o.recipient_phone,
              when: `${prettyDate(o.delivery_date)}${o.delivery_slot ? ", " + o.delivery_slot : ""}`, daysAway: days,
              address: `${o.address_line}, ${o.pincode}`, paid: Boolean(o.paid_at), total: rupees(o.total_paise),
              payBy: o.pay_by ? prettyDate(o.pay_by) : "", items: o.order_items.map((i) => `${i.item_name}${i.qty > 1 ? " × " + i.qty : ""}`),
              card: o.card_message, note: o.customer_note, ownerNote: o.owner_note ?? "", payLink: o.payment_link_url ?? null, testPay: testPaymentsAllowed() && Boolean(o.payment_link_url?.includes("plink_dev_")),
              changes: o.order_changes.filter((c) => c.status === "requested").map((c) => ({ id: c.id, text: c.request_text })),
            }} />
          );
        })}
      </div>
    </>
  );
}

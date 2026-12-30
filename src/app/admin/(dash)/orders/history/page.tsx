import Link from "next/link";
import { adminDb } from "@/lib/supabase/admin";
import { rupees } from "@/lib/money";
import { prettyDate } from "@/lib/dates";
import { adminRef } from "@/lib/ref";
import { Title } from "../../ui";
import { OrdersTabs } from "../OrdersTabs";
import { orderCounts } from "../counts";

type Row = {
  id: number; ref: string; status: string; delivery_date: string; delivered_at: string | null; created_at: string; closed_at: string | null; close_reason: string | null;
  recipient_name: string; address_line: string; pincode: string; total_paise: number; paid_at: string | null; customer_id: string;
  customers: { name: string; phone: string }; basket_sizes: { name: string }; presets: { name: string } | null;
  order_items: { item_name: string; qty: number }[]; feedback: { rating: number } | null;
};
const OUTCOME: Record<string, string> = { delivered: "Delivered", cancelled: "Cancelled", declined: "Declined", expired: "Expired" };
const FILTERS = [["all", "All"], ["delivered", "Delivered"], ["cancelled", "Cancelled"], ["declined", "Declined"], ["expired", "Expired"]] as const;

export default async function History({ searchParams }: { searchParams: Promise<{ show?: string; q?: string }> }) {
  const [sp, counts, { data }] = await Promise.all([
    searchParams, orderCounts(),
    adminDb().from("orders")
      .select("id, ref, status, delivery_date, delivered_at, created_at, closed_at, close_reason, recipient_name, address_line, pincode, total_paise, paid_at, customer_id, customers(name, phone), basket_sizes(name), presets(name), order_items(item_name, qty), feedback(rating)")
      .in("status", ["delivered", "cancelled", "declined", "expired"]).order("delivery_date", { ascending: false }).limit(500),
  ]);
  const all = (data ?? []) as unknown as Row[];
  const done = all.filter((o) => o.status === "delivered");

  // ── Insights, all worked out from delivered orders ──
  const earned = done.reduce((n, o) => n + (o.paid_at ? o.total_paise : 0), 0);
  const avg = done.length ? Math.round(earned / done.length) : 0;
  const tally = (keys: string[]) => { const m = new Map<string, number>(); keys.forEach((k) => m.set(k, (m.get(k) ?? 0) + 1)); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
  const topHamper = tally(done.map((o) => o.presets?.name ?? "Build your own"))[0];
  const topSize = tally(done.map((o) => o.basket_sizes.name))[0];
  const byCustomer = new Map<string, { name: string; n: number; spent: number }>();
  done.forEach((o) => { const c = byCustomer.get(o.customer_id) ?? { name: o.customers.name, n: 0, spent: 0 }; c.n += 1; c.spent += o.paid_at ? o.total_paise : 0; byCustomer.set(o.customer_id, c); });
  const customers = [...byCustomer.values()].sort((a, b) => b.n - a.n || b.spent - a.spent);
  const repeat = customers.filter((c) => c.n > 1).length;
  const rated = done.flatMap((o) => (o.feedback ? [o.feedback.rating] : []));
  const rating = rated.length ? rated.reduce((a, b) => a + b, 0) / rated.length : null;
  const monthKey = (o: Row) => (o.delivered_at ?? o.delivery_date).slice(0, 7);
  const months = tally(done.map(monthKey)).sort((a, b) => a[0].localeCompare(b[0])).slice(-6);
  const busiest = [...months].sort((a, b) => b[1] - a[1])[0];
  const maxMonth = Math.max(1, ...months.map((m) => m[1]));
  const monthName = (k: string) => new Date(k + "-01T00:00:00Z").toLocaleDateString("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" });

  // ── The list, filtered ──
  const show = FILTERS.some(([k]) => k === sp.show) ? sp.show! : "all";
  const q = (sp.q ?? "").trim().toLowerCase();
  const list = all.filter((o) => (show === "all" || o.status === show) &&
    (!q || adminRef(o.ref, o.customers.name).toLowerCase().includes(q) || o.customers.name.toLowerCase().includes(q) || o.recipient_name.toLowerCase().includes(q)));

  return (
    <>
      <Title sub="Every order that is finished. Nothing here needs doing; it is for looking back and seeing what works.">Order history</Title>
      <OrdersTabs on="history" active={counts.active} past={counts.past} />

      {done.length === 0 ? (
        <p className="rounded-2xl bg-[#ECE8EC] p-6 text-muted">No finished orders yet. Once an order is delivered it appears here, and the numbers below start filling in.</p>
      ) : (
        <section aria-label="Insights" className="mb-6 flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Delivered" value={String(done.length)} help="Orders completed so far" />
            <Stat label="Money in" value={rupees(earned)} help="Paid by customers for those orders" />
            <Stat label="Average order" value={rupees(avg)} help="What a typical order is worth" />
            <Stat label="Came back" value={String(repeat)} help={repeat === 1 ? "customer has ordered more than once" : "customers have ordered more than once"} />
          </div>
          <div className="rounded-3xl bg-[#ECE8EC] p-4 text-[15px] text-[#4A454B]">
            <p className="text-[13px] uppercase tracking-wider text-[#6F6A70]">What sells</p>
            <ul className="mt-2 flex flex-col gap-1.5">
              {topHamper && <li>Most ordered hamper: <b>{topHamper[0]}</b> ({topHamper[1]} time{topHamper[1] === 1 ? "" : "s"})</li>}
              {topSize && <li>Most popular size: <b>{topSize[0]}</b></li>}
              {busiest && <li>Busiest month: <b>{monthName(busiest[0])}</b> ({busiest[1]} order{busiest[1] === 1 ? "" : "s"})</li>}
              {rating !== null && <li>Average rating: <b>{rating.toFixed(1)} of 5</b> from {rated.length} customer{rated.length === 1 ? "" : "s"}</li>}
            </ul>
          </div>
          {months.length > 1 && (
            <div className="rounded-3xl bg-[#ECE8EC] p-4">
              <p className="text-[13px] uppercase tracking-wider text-[#6F6A70]">Orders delivered each month</p>
              <ul className="mt-3 flex h-28 items-end gap-2">
                {months.map(([k, n]) => (
                  <li key={k} className="flex flex-1 flex-col items-center justify-end gap-1">
                    <span className="text-[13px] text-[#4A454B]">{n}</span>
                    <span className="w-full rounded-t-lg bg-[#8E888F]" style={{ height: `${Math.max(8, (n / maxMonth) * 64)}px` }} />
                    <span className="text-[12px] text-[#6F6A70]">{monthName(k)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {customers.length > 0 && (
            <div className="rounded-3xl bg-[#ECE8EC] p-4 text-[15px] text-[#4A454B]">
              <p className="text-[13px] uppercase tracking-wider text-[#6F6A70]">Your best customers</p>
              <ul className="mt-2 flex flex-col gap-1.5">
                {customers.slice(0, 3).map((c) => <li key={c.name} className="flex justify-between gap-3"><span>{c.name}</span><span className="text-[#6F6A70]">{c.n} order{c.n === 1 ? "" : "s"} · {rupees(c.spent)}</span></li>)}
              </ul>
            </div>
          )}
          {(counts.cancelled + counts.declined + counts.expired) > 0 && (
            <p className="px-1 text-[14px] text-[#6F6A70]">Not completed: {counts.cancelled} cancelled by customers, {counts.declined} declined by you, {counts.expired} expired (no reply or no payment).</p>
          )}
        </section>
      )}

      <form className="mb-3 flex gap-2" role="search">
        <input name="q" defaultValue={sp.q ?? ""} placeholder="Search a name or VB number" aria-label="Search orders" className="field flex-1" />
        {show !== "all" && <input type="hidden" name="show" value={show} />}
        <button className="btn btn-soft">Search</button>
      </form>
      <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4">
        {FILTERS.map(([k, label]) => (
          <Link key={k} href={`/admin/orders/history?show=${k}${q ? `&q=${encodeURIComponent(sp.q ?? "")}` : ""}`}
            className={`flex min-h-11 shrink-0 items-center rounded-full border-[1.5px] px-4 text-[14px] ${show === k ? "border-[#6F6A70] bg-[#6F6A70] text-white" : "border-[#D5D0D6] bg-white text-muted"}`}>{label}</Link>
        ))}
      </div>

      {list.length === 0 && <p className="rounded-2xl bg-[#ECE8EC] p-5 text-muted">No orders match.</p>}
      <ul className="flex flex-col gap-2">
        {list.map((o) => (
          <li key={o.id}>
            <details className="rounded-2xl bg-[#ECE8EC] px-4 py-3 text-[#4A454B]">
              <summary className="flex min-h-11 cursor-pointer flex-col justify-center gap-0.5">
                <span className="flex items-start justify-between gap-3">
                  <span className="text-[16px] font-medium">{adminRef(o.ref, o.customers.name)}</span>
                  <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-[12px] text-[#6F6A70]">{OUTCOME[o.status]}</span>
                </span>
                <span className="text-[14px] text-[#6F6A70]">{o.presets?.name ?? "Build your own"} · {o.basket_sizes.name} · {prettyDate(o.delivery_date)} · {rupees(o.total_paise)}</span>
              </summary>
              <div className="mt-3 flex flex-col gap-2 text-[14px] text-[#6F6A70]">
                <p>For {o.recipient_name}, {o.address_line}, {o.pincode}</p>
                {o.order_items.length > 0 && <p>{o.order_items.map((i) => `${i.item_name}${i.qty > 1 ? " × " + i.qty : ""}`).join(", ")}</p>}
                {o.close_reason && <p className="italic">“{o.close_reason}”</p>}
                {o.feedback && <p>Rated {o.feedback.rating} of 5</p>}
                <a href={`tel:${o.customers.phone}`} className="self-start underline">Call {o.customers.name}</a>
              </div>
            </details>
          </li>
        ))}
      </ul>
    </>
  );
}

function Stat({ label, value, help }: { label: string; value: string; help: string }) {
  return (
    <div className="rounded-2xl bg-[#ECE8EC] p-3.5 text-[#4A454B]">
      <p className="text-[13px] text-[#6F6A70]">{label}</p>
      <p className="font-display text-[28px] leading-tight">{value}</p>
      <p className="text-[12px] leading-snug text-[#6F6A70]">{help}</p>
    </div>
  );
}

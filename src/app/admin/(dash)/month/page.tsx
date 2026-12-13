import { adminDb } from "@/lib/supabase/admin";
import { rupees } from "@/lib/money";
import { Title } from "../ui";
import { ExpenseForm } from "./ExpenseForm";

type Row = {
  month: string; requests: number; accepted: number; declined: number; expired: number; cancelled: number; delivered: number; pending: number;
  revenue_paise: number; cash_refunds_paise: number; credit_issued_paise: number; cogs_paise: number; gross_profit_paise: number;
  gross_margin_pct: number | null; capex_paise: number; opex_paise: number; operating_profit_paise: number;
  avg_rating: number | null; ratings: number; low_ratings: number;
};

export default async function Month({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { data } = await adminDb().from("monthly_summary").select("*");
  const rows = (data ?? []) as Row[];
  const r = rows.find((x) => x.month === m) ?? rows[0];
  const label = (iso: string) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <>
      <Title sub="From orders, payments and the spending you log. Refunds are taken off revenue; store credit is shown separately.">{r ? label(r.month) : "This month"}</Title>
      {rows.length > 1 && (
        <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4">
          {rows.map((x) => <a key={x.month} href={`?m=${x.month}`} className={`flex min-h-11 shrink-0 items-center rounded-full border-[1.5px] px-4 text-[14px] ${x.month === r?.month ? "border-plum bg-plum text-white" : "border-[#D9CAD6] bg-white text-plum"}`}>{label(x.month)}</a>)}
        </div>
      )}
      {!r ? <p className="rounded-2xl bg-white p-6 text-muted">No orders yet.</p> : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[["Revenue", rupees(r.revenue_paise), `${r.delivered} delivered`],
              ["Gross margin", r.gross_margin_pct === null ? "—" : `${r.gross_margin_pct}%`, "after cost of goods"],
              ["Profit", rupees(r.operating_profit_paise), "after costs and fees"],
              ["Rating", r.avg_rating ? String(r.avg_rating) : "—", `${r.ratings} rating${r.ratings === 1 ? "" : "s"}`]].map(([k, v, sub]) => (
              <div key={k} className="rounded-2xl bg-white p-4"><p className="text-[12px] uppercase tracking-wider text-mauve">{k}</p><p className="mt-1 font-display text-[30px] font-semibold leading-tight">{v}</p><p className="text-[13px] text-muted">{sub}</p></div>
            ))}
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <dl className="rounded-3xl bg-white p-5">
              <h2 className="mb-2 text-[16px] font-medium">Orders</h2>
              {[["Requests received", r.requests], ["Accepted", r.accepted], ["Declined", r.declined], ["Expired", r.expired], ["Cancelled", r.cancelled], ["Delivered", r.delivered], ["Still in progress", r.pending]].map(([k, v]) => (
                <div key={k as string} className="flex justify-between border-t border-line py-2 text-[15px]"><dt>{k}</dt><dd className="font-medium">{v}</dd></div>))}
            </dl>
            <dl className="rounded-3xl bg-white p-5">
              <h2 className="mb-2 text-[16px] font-medium">Money</h2>
              {[["Revenue (after refunds)", r.revenue_paise], ["Cash refunded", r.cash_refunds_paise], ["Store credit issued", r.credit_issued_paise], ["Cost of goods", r.cogs_paise], ["Gross profit", r.gross_profit_paise], ["Fees and other costs", r.opex_paise], ["CapEx (baskets, tools)", r.capex_paise]].map(([k, v]) => (
                <div key={k as string} className="flex justify-between border-t border-line py-2 text-[15px]"><dt>{k}</dt><dd className="font-medium">{rupees(v as number)}</dd></div>))}
            </dl>
          </div>
          {r.low_ratings > 0 && <a href="/admin/feedback" className="rounded-2xl bg-alert-soft p-4 text-[15px] text-alert">{r.low_ratings} rating{r.low_ratings === 1 ? "" : "s"} of 3 or below this month. Open feedback →</a>}
        </div>
      )}
      <h2 className="mb-2 mt-8 font-display text-[26px] text-plum">Log a cost</h2>
      <ExpenseForm />
    </>
  );
}

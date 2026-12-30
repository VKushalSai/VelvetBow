import { adminRef } from "@/lib/ref";
import { adminDb } from "@/lib/supabase/admin";
import { prettyDateTime } from "@/lib/dates";
import { Title } from "../ui";
import { RepliedButton } from "./RepliedButton";

export default async function Feedback() {
  const { data } = await adminDb().from("feedback_list").select("*").order("created_at", { ascending: false }).limit(100);
  const rows = (data ?? []) as { order_id: number; ref: string; customer: string; basket: string; rating: number; comment: string | null; replied_at: string | null; created_at: string; phone: string }[];
  return (
    <>
      <Title sub="Collected on WhatsApp and the tracking page after delivery. Ratings of 3 or below are flagged so you can reply personally.">Feedback</Title>
      {rows.length === 0 && <p className="rounded-2xl bg-white p-6 text-muted">No ratings yet.</p>}
      <ul className="flex flex-col gap-3">
        {rows.map((f) => {
          const flag = f.rating <= 3 && !f.replied_at;
          return (
            <li key={f.order_id} className={`rounded-3xl border-[1.5px] bg-white p-5 ${flag ? "border-[#E9A99A]" : "border-white"}`}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-[16px] font-medium">{f.customer} · {f.basket}</p>
                <span className="shrink-0 text-[18px] text-gold" aria-label={`${f.rating} out of 5`}>{"★".repeat(f.rating)}<span className="text-[#D9CAD6]">{"★".repeat(5 - f.rating)}</span></span>
              </div>
              <p className="text-[13px] text-faint">{adminRef(f.ref, f.customer)} · {prettyDateTime(f.created_at)}</p>
              {f.comment && <p className="mt-2 text-[15px] leading-relaxed">{f.comment}</p>}
              {f.rating <= 3 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <a href={`https://wa.me/${f.phone.replace(/\D/g, "")}`} className="btn btn-primary min-h-10 text-[14px]">Reply on WhatsApp</a>
                  {!f.replied_at ? <RepliedButton orderId={f.order_id} /> : <span className="self-center text-[14px] text-ok">Replied</span>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

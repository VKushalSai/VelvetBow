import { adminDb } from "@/lib/supabase/admin";
import { rupees } from "@/lib/money";
import { Title } from "../ui";
import { OfferForm, OfferToggle } from "./OfferForm";

export default async function Offers() {
  const db = adminDb();
  const [{ data: offers }, { data: sizes }] = await Promise.all([
    db.from("offers").select("id, name, kind, value, size_ids, starts_at, ends_at, active").order("starts_at", { ascending: false }),
    db.from("basket_sizes").select("id, name").order("sort"),
  ]);
  const sizeName = new Map((sizes ?? []).map((s) => [s.id as number, s.name as string]));
  const fmt = (t: string) => new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
  return (
    <>
      <Title sub="Festival offers apply automatically to new requests between the dates you set. The best one wins if several match.">Offers</Title>
      <OfferForm sizes={(sizes ?? []) as { id: number; name: string }[]} />
      <ul className="mt-4 flex flex-col gap-2">
        {(offers ?? []).map((o) => (
          <li key={o.id} className="flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3">
            <div>
              <p className="text-[16px]">{o.name} · {o.kind === "percent" ? `${o.value}% off` : `${rupees(o.value)} off`}</p>
              <p className="text-[13px] text-muted">{fmt(o.starts_at)} – {fmt(o.ends_at)} · {o.size_ids?.length ? o.size_ids.map((i: number) => sizeName.get(i)).filter(Boolean).join(", ") : "All sizes"}</p>
            </div>
            <OfferToggle id={o.id} active={o.active} />
          </li>
        ))}
      </ul>
    </>
  );
}

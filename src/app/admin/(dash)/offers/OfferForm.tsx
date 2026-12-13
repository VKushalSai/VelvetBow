"use client";
import { useActionState } from "react";
import { offerAdd, offerToggle, type ActionResult } from "../../actions";
import { Note, useAct } from "../ui";

export function OfferForm({ sizes }: { sizes: { id: number; name: string }[] }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(offerAdd, {});
  return (
    <form action={action} className="flex flex-col gap-3 rounded-3xl bg-white p-5">
      <label className="label">Name<input name="name" required placeholder="Pongal 2027" className="field" /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="label">Type<select name="kind" className="field"><option value="percent">% off</option><option value="flat">₹ off</option></select></label>
        <label className="label">Amount<input name="value" inputMode="numeric" required placeholder="10" className="field" /></label>
        <label className="label">From<input name="starts" type="date" required className="field" /></label>
        <label className="label">Until<input name="ends" type="date" required className="field" /></label>
      </div>
      <label className="label">Applies to<select name="size_id" className="field"><option value="">All sizes</option>{sizes.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <Note msg={state} />
      <button disabled={pending} className="btn btn-primary">Save offer</button>
    </form>
  );
}

export function OfferToggle({ id, active }: { id: number; active: boolean }) {
  const { pending, run } = useAct();
  return (
    <button disabled={pending} onClick={() => run(() => offerToggle(id, !active))}
      className={`min-h-11 w-24 rounded-full border-[1.5px] text-[14px] ${active ? "border-[#BFDCC8] bg-ok-soft text-ok" : "border-line text-muted"}`}>{active ? "On" : "Off"}</button>
  );
}

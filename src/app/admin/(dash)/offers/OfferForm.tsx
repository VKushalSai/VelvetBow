"use client";
import { useActionState, useState } from "react";
import { offerAdd, offerToggle, type ActionResult } from "../../actions";
import { Note, useAct } from "../ui";

export function OfferForm({ sizes }: { sizes: { id: number; name: string }[] }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(offerAdd, {});
  const [picked, setPicked] = useState<number[]>([]); // empty = all sizes
  const toggle = (id: number) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  return (
    <form action={action} className="flex flex-col gap-3 rounded-3xl bg-white p-5">
      <label className="label">Sale name (customers see this next to the price)<input name="name" required maxLength={40} placeholder="Pongal 2027" className="field" /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="label">Type<select name="kind" className="field"><option value="percent">% off</option><option value="flat">₹ off</option></select></label>
        <label className="label">Amount<input name="value" inputMode="numeric" required placeholder="10" className="field" /></label>
        <label className="label">From<input name="starts" type="date" required className="field" /></label>
        <label className="label">Until<input name="ends" type="date" required className="field" /></label>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="label mb-1">Applies to (tap one or more)</legend>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setPicked([])} aria-pressed={picked.length === 0}
            className={`min-h-11 rounded-full border-[1.5px] px-4 text-[15px] ${picked.length === 0 ? "border-plum bg-plum text-white" : "border-[#D9CAD6] bg-white text-plum"}`}>All sizes</button>
          {sizes.map((s) => (
            <button key={s.id} type="button" onClick={() => toggle(s.id)} aria-pressed={picked.includes(s.id)}
              className={`min-h-11 rounded-full border-[1.5px] px-4 text-[15px] ${picked.includes(s.id) ? "border-plum bg-plum text-white" : "border-[#D9CAD6] bg-white text-plum"}`}>{s.name}</button>
          ))}
        </div>
        {picked.map((id) => <input key={id} type="hidden" name="size_ids" value={id} />)}
      </fieldset>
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

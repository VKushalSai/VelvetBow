"use client";
import { startTransition, useActionState, useState } from "react";
import Link from "next/link";
import { phoneOrderAction, type ActionResult } from "../../actions";
import { Note } from "../ui";

export function PhoneOrderForm({ options, today, rushBefore }: { options: { value: string; label: string; price: number }[]; today: string; rushBefore: string }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(phoneOrderAction, {});
  const [basket, setBasket] = useState(options[0]?.value ?? "");
  const [date, setDate] = useState(today);
  const [fee, setFee] = useState("");
  const [pay, setPay] = useState<"link" | "paid">("link");
  const rush = date < rushBefore;
  const price = (options.find((o) => o.value === basket)?.price ?? 0) / 100 + (rush ? Number(fee || 0) : 0);

  if (state.ok) return (
    <div className="flex flex-col gap-4 rounded-3xl bg-white p-6">
      <p className="font-display text-[30px] text-plum">{state.message}</p>
      <p className="text-[15px] text-muted">{pay === "paid" ? "Saved as paid. It goes into Prepping on its prep day, and the customer has their confirmation and bill." : "Confirmed, and the customer has a WhatsApp with the payment link. When they pay, prepping starts by itself on the prep day."}</p>
      <div className="flex gap-2"><Link href="/admin/orders" className="btn btn-primary flex-1">See it in Orders</Link><a href="/admin/new" className="btn btn-soft flex-1">Add another</a></div>
    </div>
  );

  return (
    <form onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => action(data)); }} className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-3 rounded-3xl bg-white p-5">
        <legend className="px-1 text-[16px] font-medium">Customer</legend>
        <label className="label">Name<input name="customerName" required className="field" /></label>
        <label className="label">WhatsApp number<input name="customerPhone" type="tel" inputMode="tel" required className="field" /></label>
        <label className="label">Email for the bill (optional)<input name="customerEmail" type="email" className="field" /></label>
      </fieldset>
      <fieldset className="flex flex-col gap-3 rounded-3xl bg-white p-5">
        <legend className="px-1 text-[16px] font-medium">Delivery</legend>
        <label className="label">Recipient<input name="recipientName" required className="field" /></label>
        <label className="label">Address<textarea name="address" rows={2} required className="field" /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="label">Pincode<input name="pincode" inputMode="numeric" pattern="\d{6}" maxLength={6} required className="field" /></label>
          <label className="label">Date<input name="deliveryDate" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} required className="field" /></label>
        </div>
        {rush && <p className="rounded-xl bg-warn-soft px-3 py-2 text-[14px] text-warn">Rush order. Add a rush fee if you charge one.</p>}
      </fieldset>
      <fieldset className="flex flex-col gap-3 rounded-3xl bg-white p-5">
        <legend className="px-1 text-[16px] font-medium">Basket</legend>
        <label className="label">Basket<select name="basket" value={basket} onChange={(e) => setBasket(e.target.value)} className="field">{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
        {rush && <label className="label">Rush fee (₹)<input name="rushFee" inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value)} placeholder="0" className="field" /></label>}
        <label className="label">What you agreed (contents, colours, timing)<textarea name="notes" rows={3} className="field" /></label>
        <label className="label">Card message<textarea name="cardMessage" rows={2} className="field" /></label>
      </fieldset>
      <fieldset className="flex flex-col gap-2 rounded-3xl bg-white p-5">
        <legend className="px-1 text-[16px] font-medium">Payment</legend>
        {([["link", "Send a payment link on WhatsApp"], ["paid", "Already paid (UPI or cash)"]] as const).map(([v, l]) => (
          <label key={v} className={`flex min-h-12 items-center gap-3 rounded-xl border-[1.5px] px-4 text-[15px] ${pay === v ? "border-plum bg-plum-soft" : "border-line"}`}>
            <input type="radio" name="pay" value={v} checked={pay === v} onChange={() => setPay(v)} className="size-5 accent-plum" />{l}
          </label>
        ))}
      </fieldset>
      <Note msg={state} />
      <div className="bottom-bar -mx-4 border-t border-line bg-white px-4 pt-3 md:mx-0 md:rounded-2xl md:border">
        <button disabled={pending} className="btn btn-primary w-full">{pending ? "Creating…" : `Create order · ₹${price.toLocaleString("en-IN")}`}</button>
      </div>
    </form>
  );
}

"use client";
import { startTransition, useActionState, useState } from "react";
import Link from "next/link";
import { submitRequest, type FormState } from "../actions";
import { TEL_LINK, BUSINESS_PHONE_DISPLAY } from "@/lib/public-env";

export function RequestForm({ preset, size, items, minDate, minDateLabel }: { preset?: string; size?: string; items?: string; minDate: string; minDateLabel: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(submitRequest, {});
  const [msgLen, setMsgLen] = useState(0);
  // Submitting by hand (not via the form's action) stops React from clearing the fields when the server finds a problem.
  return (
    <form onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => action(data)); }} className="flex flex-col gap-4">
      <input type="hidden" name="preset" value={preset ?? ""} />
      <input type="hidden" name="size" value={size ?? ""} />
      <input type="hidden" name="items" value={items ?? ""} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

      <fieldset className="flex flex-col gap-4 rounded-3xl border border-line bg-white p-5">
        <legend className="px-1 text-[17px] font-medium">About you</legend>
        <label className="label">Your name<input name="customerName" required autoComplete="name" className="field" /></label>
        <label className="label">Your WhatsApp number<input name="customerPhone" type="tel" required autoComplete="tel" inputMode="tel" placeholder="98400 98700, or +65… from abroad" className="field" /></label>
        <label className="label">Email for your bill (optional)<input name="customerEmail" type="email" autoComplete="email" className="field" /></label>
      </fieldset>

      <fieldset className="flex flex-col gap-4 rounded-3xl border border-line bg-white p-5">
        <legend className="px-1 text-[17px] font-medium">Who it&apos;s for</legend>
        <label className="label">Recipient&apos;s name<input name="recipientName" required className="field" /></label>
        <label className="label">Recipient&apos;s phone (optional, for the delivery)<input name="recipientPhone" type="tel" inputMode="tel" className="field" /></label>
        <label className="label">Delivery address in Chennai<textarea name="address" required rows={3} autoComplete="street-address" className="field" /></label>
        <label className="label">Pincode<input name="pincode" required inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="postal-code" placeholder="600017" className="field" /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="label">Date (from {minDateLabel})<input name="deliveryDate" type="date" required min={minDate} defaultValue={minDate} className="field" /></label>
          <label className="label">Time of day
            <select name="deliverySlot" className="field" defaultValue="morning">
              <option value="morning">Morning</option><option value="afternoon">Afternoon</option><option value="evening">Evening</option>
            </select>
          </label>
        </div>
        <p className="text-[14px] text-muted">Need it within 7 days? <a href={TEL_LINK} className="text-plum underline">Call {BUSINESS_PHONE_DISPLAY}</a>. Rush baskets are arranged by phone.</p>
      </fieldset>

      <fieldset className="flex flex-col gap-4 rounded-3xl border border-line bg-white p-5">
        <legend className="px-1 text-[17px] font-medium">The personal touch</legend>
        <label className="label">Card message
          <textarea name="cardMessage" rows={3} maxLength={500} onChange={(e) => setMsgLen(e.target.value.length)} placeholder="Happy birthday, Amma. With all our love." className="field" />
          <span className="self-end text-[12px] text-faint">{msgLen}/500</span>
        </label>
        <label className="label">Anything special? Colours, allergies, a surprise<textarea name="note" rows={3} maxLength={1000} className="field" /></label>
        <label className="flex min-h-11 items-center gap-3 text-[16px]"><input type="checkbox" name="callRequested" className="size-5 accent-plum" />Please call me to talk it through</label>
      </fieldset>

      <label className="flex items-start gap-3 px-1 text-[15px] leading-relaxed text-muted">
        <input type="checkbox" name="agreed" required className="mt-1 size-5 shrink-0 accent-plum" />
        <span>I understand nothing is charged until you confirm, and I&apos;ve read the <Link href="/policies" className="text-plum underline">cancellation policy</Link>: full refund before prepping, 75% refund or 100% store credit while prepping, no cancellation once arranging begins.</span>
      </label>

      {state.error && <p role="alert" className="rounded-2xl bg-alert-soft px-4 py-3 text-[15px] text-alert">{state.error}</p>}

      <div className="bottom-bar -mx-4 border-t border-line bg-white px-4 pt-3 md:mx-0 md:border-0 md:bg-transparent md:px-0">
        <button disabled={pending} className="btn btn-primary w-full">{pending ? "Sending your request…" : "Send my request"}</button>
        <p className="mt-2 text-center text-[13px] text-faint">Nothing is charged now.</p>
      </div>
    </form>
  );
}

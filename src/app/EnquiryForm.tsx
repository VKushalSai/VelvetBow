"use client";
import { startTransition, useActionState } from "react";
import { submitEnquiry, type FormState } from "./actions";

export function EnquiryForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(submitEnquiry, {});
  if (state.done) return <p className="rounded-3xl bg-white p-6 text-[17px] leading-relaxed text-plum">{state.message}</p>;
  return (
    <form onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => action(data)); }} className="flex flex-col gap-4 rounded-3xl border border-line bg-white p-5">
      <h3 className="text-[19px] font-medium">Ask for a quote</h3>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      <label className="label">Your name<input name="name" required autoComplete="name" className="field" /></label>
      <label className="label">Your WhatsApp number<input name="phone" type="tel" required autoComplete="tel" inputMode="tel" placeholder="98400 98700" className="field" /></label>
      <label className="label">Occasion<input name="event" placeholder="Wedding, seemantham, housewarming…" className="field" /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="label">Event date<input name="eventDate" type="date" className="field" /></label>
        <label className="label">How many<input name="quantity" type="number" inputMode="numeric" min={1} required placeholder="150" className="field" /></label>
      </div>
      <label className="label">Budget per piece (₹)<input name="budget" type="number" inputMode="numeric" min={0} placeholder="250" className="field" /></label>
      <label className="label">Colours and contents in mind<textarea name="notes" rows={3} className="field" /></label>
      {state.error && <p role="alert" className="rounded-xl bg-alert-soft px-4 py-3 text-[15px] text-alert">{state.error}</p>}
      <button disabled={pending} className="btn btn-primary">{pending ? "Sending…" : "Send enquiry"}</button>
    </form>
  );
}

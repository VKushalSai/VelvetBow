"use client";
import { useActionState, useState, useTransition } from "react";
import { cancelOrderAction, changeRequestAction, rateAction, type FormState } from "../../actions";
import { StarIcon } from "@/components/Icons";

type Option = { kind: "cash" | "store_credit"; amountLabel: string; label: string };

export function CancelBox({ token, options, freeCancel }: { token: string; options: Option[]; freeCancel: boolean }) {
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState<Option["kind"] | null>(options[0]?.kind ?? null);
  const [result, setResult] = useState<FormState>({});
  const [pending, start] = useTransition();
  if (result.done) return <p className="rounded-2xl bg-plum-soft p-4 text-[15px] text-plum">Cancelled. {result.message}</p>;
  if (!open) return <button onClick={() => setOpen(true)} className="min-h-11 text-[15px] text-muted underline">{freeCancel ? "Cancel this order" : "Need to cancel?"}</button>;
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line p-4">
      <p className="text-[16px] font-medium">{freeCancel ? "Cancel this order?" : "How would you like your money back?"}</p>
      {freeCancel && <p className="text-[15px] text-muted">{options.length ? "You'll get a full refund." : "Nothing has been charged."}</p>}
      {!freeCancel && options.map((o) => (
        <label key={o.kind} className={`flex min-h-12 items-center justify-between gap-3 rounded-xl border-[1.5px] px-4 ${pick === o.kind ? "border-plum bg-plum-soft" : "border-line"}`}>
          <span className="flex items-center gap-3"><input type="radio" name="refund" checked={pick === o.kind} onChange={() => setPick(o.kind)} className="size-5 accent-plum" />{o.label}</span>
          <span className="text-plum">{o.amountLabel}</span>
        </label>
      ))}
      {result.error && <p role="alert" className="text-[15px] text-alert">{result.error}</p>}
      <div className="flex gap-3">
        <button onClick={() => setOpen(false)} className="btn btn-soft flex-1">Keep my order</button>
        <button disabled={pending} onClick={() => start(async () => setResult(await cancelOrderAction(token, pick)))} className="btn flex-1 border-[1.5px] border-alert text-alert">{pending ? "Cancelling…" : "Cancel order"}</button>
      </div>
    </div>
  );
}

export function ChangeBox({ token }: { token: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(changeRequestAction.bind(null, token), {});
  if (state.done) return <p className="rounded-2xl bg-plum-soft p-4 text-[15px] text-plum">{state.message}</p>;
  return (
    <form action={action} className="flex flex-col gap-3">
      <label className="label">What would you like to change?<textarea name="text" rows={3} required placeholder="Swap the pomegranate for mangoes, add a candle…" className="field" /></label>
      <p className="text-[13px] text-faint">Anything added is sent as a separate payment link. Removed items aren&apos;t refunded.</p>
      {state.error && <p role="alert" className="text-[15px] text-alert">{state.error}</p>}
      <button disabled={pending} className="btn btn-primary">{pending ? "Sending…" : "Send change request"}</button>
    </form>
  );
}

export function RateBox({ token }: { token: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(rateAction.bind(null, token), {});
  const [rating, setRating] = useState(0);
  if (state.done) return <p className="rounded-2xl bg-plum-soft p-4 text-[16px] text-plum">{state.message}</p>;
  return (
    <form action={action} id="rate" className="flex flex-col gap-3">
      <p className="text-[17px] font-medium">How did we do?</p>
      <input type="hidden" name="rating" value={rating} />
      <div role="radiogroup" aria-label="Rating out of 5" className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button type="button" key={n} role="radio" aria-checked={rating === n} aria-label={`${n} out of 5`} onClick={() => setRating(n)}
            className={`flex size-12 items-center justify-center rounded-xl ${n <= rating ? "text-gold" : "text-[#D9CAD6]"}`}>
            <StarIcon filled={n <= rating} />
          </button>
        ))}
      </div>
      <textarea name="comment" rows={3} maxLength={2000} aria-label="Tell us more" placeholder="Tell us more (optional)" className="field" />
      {state.error && <p role="alert" className="text-[15px] text-alert">{state.error}</p>}
      <button disabled={pending || rating === 0} className="btn btn-primary">{pending ? "Sending…" : "Send feedback"}</button>
    </form>
  );
}

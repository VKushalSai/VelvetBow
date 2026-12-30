"use client";
import { useState } from "react";
import { changeAction, ownerCancelAction, ownerNoteAction, stageAction } from "../../actions";
import { Note, useAct } from "../ui";
import { PhoneIcon } from "@/components/Icons";
import type { Stage } from "@/lib/orders";

type O = { id: number; ref: string; status: string; rush: boolean; phoneOrder: boolean; title: string; who: string; customerPhone: string;
  recipientPhone: string | null; when: string; daysAway: number; address: string; paid: boolean; total: string; payBy: string;
  items: string[]; card: string | null; note: string | null; ownerNote: string; payLink: string | null; changes: { id: number; text: string }[] };

const STAGES: { key: Stage; label: string }[] = [
  { key: "prepping", label: "Prepping" }, { key: "arranging", label: "Arranging" }, { key: "shipping", label: "On the way" }, { key: "delivered", label: "Delivered" },
];
const ORDER = ["accepted", "prepping", "arranging", "shipping", "delivered"];

export function OrderCard({ o }: { o: O }) {
  const { pending, msg, run } = useAct();
  const [cancelling, setCancelling] = useState(false);
  const [copied, setCopied] = useState(false);
  async function copyLink() {
    if (!o.payLink) return;
    try { await navigator.clipboard.writeText(o.payLink); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { window.prompt("Copy the payment link", o.payLink); }
  }
  const at = ORDER.indexOf(o.status);
  return (
    <article className="rounded-3xl bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[18px] font-medium leading-snug">{o.title}</p>
          <p className="text-[13px] text-mauve">{o.ref}{o.rush && " · Rush"}{o.phoneOrder && " · Phone"}</p>
        </div>
        <span className={`shrink-0 rounded-full px-3 py-1 text-[13px] ${o.paid ? "bg-ok-soft text-ok" : "bg-warn-soft text-warn"}`}>{o.paid ? `Paid ${o.total}` : `Unpaid · due ${o.payBy}`}</span>
      </div>
      <p className="mt-3 text-[15px]">{o.who}</p>
      <p className="text-[15px] text-muted">{o.when} · {o.daysAway <= 0 ? "today" : `in ${o.daysAway} day${o.daysAway === 1 ? "" : "s"}`}</p>

      <div role="group" aria-label="Stage" className="mt-4 grid grid-cols-4 gap-1.5">
        {STAGES.map((s, i) => {
          const idx = i + 1, locked = s.key === "prepping" && !o.paid, current = idx === at, done = idx < at, next = idx === at + 1;
          return (
            <button key={s.key} disabled={pending || locked || !next} onClick={() => run(() => stageAction(o.id, s.key))}
              className={`min-h-12 rounded-xl border-[1.5px] px-1 text-[13px] leading-tight ${current ? "border-plum bg-plum text-white" : done ? "border-plum-soft bg-plum-soft text-plum" : next && !locked ? "border-plum text-plum" : "border-line text-faint"}`}>
              {s.label}
            </button>
          );
        })}
      </div>
      {!o.paid && o.status === "accepted" && (
        <div className="mt-2 flex flex-col gap-2">
          <p className="text-[13px] text-muted">Prepping unlocks when they pay.</p>
          {o.payLink && (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={copyLink} className="btn btn-soft min-h-10 text-[14px]">{copied ? "Copied" : "Copy payment link"}</button>
              <a href={o.payLink} target="_blank" rel="noopener noreferrer" className="btn btn-soft min-h-10 text-[14px]">Open link</a>
            </div>
          )}
        </div>
      )}
      <div className="mt-3"><Note msg={msg} /></div>

      {o.changes.map((c) => <ChangeRow key={c.id} id={c.id} text={c.text} />)}

      <details className="mt-3">
        <summary className="min-h-10 cursor-pointer py-2 text-[14px] text-plum">Details, contents and notes</summary>
        <div className="flex flex-col gap-3 text-[14px] text-muted">
          <a href={`https://maps.google.com/?q=${encodeURIComponent(o.address)}`} className="underline">{o.address}</a>
          <div className="flex flex-wrap gap-2">
            <a href={`tel:${o.customerPhone}`} className="btn btn-soft min-h-10 text-[14px]"><PhoneIcon size={16} />Customer</a>
            {o.recipientPhone && <a href={`tel:${o.recipientPhone}`} className="btn btn-soft min-h-10 text-[14px]"><PhoneIcon size={16} />Recipient</a>}
          </div>
          <ul className="list-disc pl-5">{o.items.map((i) => <li key={i}>{i}</li>)}</ul>
          {o.card && <p className="italic">Card: “{o.card}”</p>}
          {o.note && <p className="italic">Customer note: “{o.note}”</p>}
          <label className="label">Your private note
            <textarea defaultValue={o.ownerNote} rows={2} className="field" onBlur={(e) => e.target.value !== o.ownerNote && run(() => ownerNoteAction(o.id, e.target.value))} />
          </label>
          {["accepted", "prepping"].includes(o.status) && (cancelling ? (
            <form onSubmit={(e) => { e.preventDefault(); const reason = String(new FormData(e.currentTarget).get("reason")); run(() => ownerCancelAction(o.id, reason)); }} className="flex flex-col gap-2 rounded-xl border border-line p-3">
              <label className="label">Reason (shown to the customer)<input name="reason" className="field" placeholder="We can't source lilies this week" /></label>
              <p>{o.paid ? "They'll get a full refund." : "Nothing was charged."}</p>
              <div className="flex gap-2"><button type="button" onClick={() => setCancelling(false)} className="btn btn-soft flex-1">Back</button><button disabled={pending} className="btn flex-1 border-[1.5px] border-alert text-alert">Cancel order</button></div>
            </form>
          ) : <button onClick={() => setCancelling(true)} className="self-start text-alert underline">Cancel this order…</button>)}
        </div>
      </details>
    </article>
  );
}

function ChangeRow({ id, text }: { id: number; text: string }) {
  const { pending, msg, run } = useAct();
  const [extra, setExtra] = useState("");
  if (msg.ok) return null;
  return (
    <div className="mt-3 rounded-2xl bg-warn-soft p-3 text-[14px]">
      <p className="font-medium text-warn">Change requested</p>
      <p className="mt-1 italic">“{text}”</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button disabled={pending} onClick={() => run(() => changeAction(id, "approve", "0"))} className="btn btn-soft min-h-10 text-[14px]">Done, no charge</button>
        <input value={extra} onChange={(e) => setExtra(e.target.value)} inputMode="numeric" placeholder="₹ extra" aria-label="Extra amount in rupees" className="field w-24 !py-2" />
        <button disabled={pending || !extra} onClick={() => run(() => changeAction(id, "charge", extra))} className="btn btn-primary min-h-10 text-[14px]">Send link</button>
        <button disabled={pending} onClick={() => run(() => changeAction(id, "reject", "0"))} className="min-h-10 px-2 text-muted underline">Can&apos;t do</button>
      </div>
      <Note msg={msg} />
    </div>
  );
}

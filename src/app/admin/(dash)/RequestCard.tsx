"use client";
import { useState } from "react";
import { acceptAction, declineAction } from "../actions";
import { Note, useAct } from "./ui";
import { PhoneIcon } from "@/components/Icons";

type R = { id: number; ref: string; title: string; who: string; phone: string; date: string; total: string; hours: number;
  note: string | null; card: string | null; call: boolean; items: string[]; credit: number; creditLabel: string };

export function RequestCard({ r }: { r: R }) {
  const { pending, msg, run } = useAct();
  const [useCredit, setUseCredit] = useState(false);
  const [confirmDecline, setConfirmDecline] = useState(false);
  if (msg.ok) return <div className="rounded-2xl bg-white p-4"><Note msg={msg} /></div>;
  return (
    <article className="rounded-3xl bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[18px] font-medium leading-snug">{r.title}</p>
          <p className="text-[13px] text-mauve">{r.ref} · {r.total}</p>
        </div>
        <span className={`shrink-0 rounded-full px-3 py-1 text-[13px] ${r.hours < 12 ? "bg-alert-soft text-alert" : "bg-plum-soft text-plum"}`}>{r.hours}h left</span>
      </div>
      <p className="mt-3 text-[15px]">{r.who}</p>
      <p className="text-[15px] text-muted">{r.date}</p>
      {r.call && <a href={`tel:${r.phone}`} className="mt-3 flex min-h-11 items-center gap-2 rounded-xl bg-warn-soft px-3 text-[15px] text-warn"><PhoneIcon size={18} /> Wants a call · {r.phone}</a>}
      {r.note && <p className="mt-3 rounded-xl bg-[#F7F3F6] px-3 py-2 text-[15px] italic">“{r.note}”</p>}
      <details className="mt-3">
        <summary className="min-h-10 cursor-pointer py-2 text-[14px] text-plum">Contents and card</summary>
        <ul className="list-disc pl-5 text-[14px] text-muted">{r.items.map((i) => <li key={i}>{i}</li>)}</ul>
        {r.card && <p className="mt-2 text-[14px] italic text-muted">Card: “{r.card}”</p>}
      </details>
      {r.credit > 0 && (
        <label className="mt-3 flex min-h-11 items-center gap-3 text-[15px]"><input type="checkbox" checked={useCredit} onChange={(e) => setUseCredit(e.target.checked)} className="size-5 accent-plum" />Use their {r.creditLabel} store credit</label>
      )}
      <div className="mt-4"><Note msg={msg} /></div>
      {confirmDecline ? (
        <div className="mt-3 flex flex-col gap-2">
          <p className="text-[14px] text-muted">They&apos;ll get a kind &ldquo;fully booked&rdquo; message. Nothing was charged.</p>
          <div className="flex gap-2">
            <button onClick={() => setConfirmDecline(false)} className="btn btn-soft flex-1">Back</button>
            <button disabled={pending} onClick={() => run(() => declineAction(r.id))} className="btn flex-1 border-[1.5px] border-alert text-alert">Decline</button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex gap-2">
          <button onClick={() => setConfirmDecline(true)} className="btn btn-soft flex-1">Decline</button>
          <button disabled={pending} onClick={() => run(() => acceptAction(r.id, useCredit))} className="btn btn-primary flex-[2]">{pending ? "Sending link…" : "Accept"}</button>
        </div>
      )}
    </article>
  );
}

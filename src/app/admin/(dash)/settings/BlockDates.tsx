"use client";
import { useActionState } from "react";
import { blockDate, unblockDate, type ActionResult } from "../../actions";
import { Note, useAct } from "../ui";

export function BlockDateForm() {
  const [state, action, pending] = useActionState<ActionResult, FormData>(blockDate, {});
  return (
    <form action={action} className="mt-3 flex flex-wrap items-end gap-2">
      <label className="label flex-1">Date<input name="day" type="date" required className="field" /></label>
      <label className="label flex-[2]">Reason (optional)<input name="reason" placeholder="Family wedding" className="field" /></label>
      <button disabled={pending} className="btn btn-primary">Block</button>
      <div className="basis-full"><Note msg={state} /></div>
    </form>
  );
}
export function UnblockButton({ day }: { day: string }) {
  const { pending, run } = useAct();
  return <button disabled={pending} onClick={() => run(() => unblockDate(day))} className="min-h-11 px-2 text-[14px] text-plum underline">Unblock</button>;
}

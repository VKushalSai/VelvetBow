"use client";
import { useState, useTransition } from "react";
import type { ActionResult } from "../actions";

// Run a server action from a button, with a pending state and a short message.
export function useAct() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<ActionResult>({});
  const run = (fn: () => Promise<ActionResult>) => start(async () => {
    try { setMsg(await fn()); } catch { setMsg({ error: "Something went wrong. Please try again." }); }
  });
  return { pending, msg, run, clear: () => setMsg({}) };
}

export function Note({ msg }: { msg: ActionResult }) {
  if (msg.error) return <p role="alert" className="rounded-xl bg-alert-soft px-3 py-2 text-[14px] text-alert">{msg.error}</p>;
  if (msg.message) return <p role="status" className="rounded-xl bg-ok-soft px-3 py-2 text-[14px] text-ok">{msg.message}</p>;
  return null;
}

export function Title({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <header className="mb-5">
      <h1 className="font-display text-[34px] leading-tight text-plum md:text-[42px]">{children}</h1>
      {sub && <p className="mt-1 text-[15px] leading-relaxed text-muted">{sub}</p>}
    </header>
  );
}

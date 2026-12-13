"use client";
import { feedbackReplied } from "../../actions";
import { useAct } from "../ui";
export function RepliedButton({ orderId }: { orderId: number }) {
  const { pending, run } = useAct();
  return <button disabled={pending} onClick={() => run(() => feedbackReplied(orderId))} className="btn btn-soft min-h-10 text-[14px]">Mark as replied</button>;
}

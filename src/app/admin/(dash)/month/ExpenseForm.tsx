"use client";
import { useActionState } from "react";
import { expenseAdd, type ActionResult } from "../../actions";
import { Note } from "../ui";

export function ExpenseForm() {
  const [state, action, pending] = useActionState<ActionResult, FormData>(expenseAdd, {});
  return (
    <form action={action} className="flex flex-col gap-3 rounded-3xl bg-white p-5">
      <p className="text-[14px] text-muted">Shopping-list spending is logged automatically. Use this for anything else.</p>
      <label className="label">What was it?<input name="description" required placeholder="10 wicker baskets" className="field" /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="label">Amount (₹)<input name="amount" inputMode="decimal" required className="field" /></label>
        <label className="label">Date<input name="spent_on" type="date" className="field" /></label>
      </div>
      <label className="label">Type
        <select name="kind" className="field" defaultValue="capex">
          <option value="capex">CapEx: baskets, tools, equipment</option><option value="cogs">Cost of goods: contents, wrapping</option>
          <option value="fees">Fees: payment, WhatsApp, delivery</option><option value="other">Other</option>
        </select>
      </label>
      <Note msg={state} />
      <button disabled={pending} className="btn btn-primary">Save</button>
    </form>
  );
}

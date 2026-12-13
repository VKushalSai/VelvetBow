import { requireOwner } from "@/lib/auth";
import { adminDb } from "@/lib/supabase/admin";
import { prettyDate, todayIST } from "@/lib/dates";
import { signOut } from "../../actions";
import { Title } from "../ui";
import { TwoStep } from "./TwoStep";
import { BlockDateForm, UnblockButton } from "./BlockDates";

export default async function Settings() {
  const { user, mfaEnabled } = await requireOwner();
  const { data: blocked } = await adminDb().from("blocked_dates").select("day, reason").gte("day", todayIST()).order("day");
  return (
    <>
      <Title sub={`Signed in as ${user.email}`}>Settings</Title>
      <section className="rounded-3xl bg-white p-5">
        <h2 className="text-[17px] font-medium">Two-step sign-in</h2>
        <TwoStep enabled={mfaEnabled} />
      </section>
      <section className="mt-4 rounded-3xl bg-white p-5">
        <h2 className="text-[17px] font-medium">Days you&apos;re not taking orders</h2>
        <p className="mt-1 text-[14px] text-muted">Customers can&apos;t choose these dates. Phone orders still can.</p>
        <ul className="mt-3 flex flex-col gap-1">
          {(blocked ?? []).map((b) => (
            <li key={b.day} className="flex items-center justify-between border-t border-line py-2 text-[15px]">
              <span>{prettyDate(b.day)}{b.reason ? ` · ${b.reason}` : ""}</span><UnblockButton day={b.day} />
            </li>
          ))}
        </ul>
        <BlockDateForm />
      </section>
      <form action={signOut} className="mt-6"><button className="btn btn-soft w-full">Sign out</button></form>
    </>
  );
}

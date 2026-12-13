import "server-only";
import { redirect } from "next/navigation";
import { sessionDb } from "@/lib/supabase/server";

// Every owner page and owner action calls this first.
// Signed in + listed in the owners table + two-step verified (once she has set it up).
export async function requireOwner() {
  const db = await sessionDb();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/admin/login");
  const { data: mfa } = await db.auth.mfa.getAuthenticatorAssuranceLevel();
  if (mfa && mfa.nextLevel === "aal2" && mfa.currentLevel !== "aal2") redirect("/admin/verify");
  const { data: isOwner } = await db.rpc("is_owner");
  if (!isOwner) redirect("/admin/login?error=not-owner");
  return { user, mfaEnabled: mfa?.nextLevel === "aal2" };
}

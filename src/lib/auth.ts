import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { sessionDb } from "@/lib/supabase/server";

// Every owner page and owner action calls this first.
// Signed in + listed in the owners table + two-step verified (once she has set it up).
// The three checks run together, and the answer is reused within one request.
export const requireOwner = cache(async () => {
  const db = await sessionDb();
  const [{ data: claims }, { data: mfa }, { data: isOwner }] = await Promise.all([
    db.auth.getClaims(), db.auth.mfa.getAuthenticatorAssuranceLevel(), db.rpc("is_owner"),
  ]);
  if (!claims?.claims?.sub) redirect("/admin/login");
  if (mfa && mfa.nextLevel === "aal2" && mfa.currentLevel !== "aal2") redirect("/admin/verify");
  if (!isOwner) redirect("/admin/login?error=not-owner");
  return { user: { id: claims.claims.sub as string, email: (claims.claims.email as string | undefined) ?? "" }, mfaEnabled: mfa?.nextLevel === "aal2" };
});

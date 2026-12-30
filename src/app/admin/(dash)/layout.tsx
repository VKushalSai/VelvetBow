import type { Metadata } from "next";
import { requireOwner } from "@/lib/auth";
import { adminDb } from "@/lib/supabase/admin";
import { AdminNav } from "./AdminNav";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function DashLayout({ children }: { children: React.ReactNode }) {
  const [, { count }] = await Promise.all([
    requireOwner(),
    adminDb().from("orders").select("id", { count: "exact", head: true }).eq("status", "requested"),
  ]);
  return (
    <div className="min-h-dvh bg-[#F7F3F6] md:flex">
      <AdminNav requests={count ?? 0} />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pb-28 pt-5 md:px-8 md:pb-12 md:pt-8">{children}</main>
    </div>
  );
}

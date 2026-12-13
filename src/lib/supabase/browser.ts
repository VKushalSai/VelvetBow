"use client";
import { createBrowserClient } from "@supabase/ssr";

// Used only for the owner's sign-in and two-step verification screens.
export function browserDb() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}

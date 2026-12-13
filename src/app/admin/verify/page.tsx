"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { browserDb } from "@/lib/supabase/browser";

// Second step after the password, once she has turned on an authenticator app.
export default function Verify() {
  const router = useRouter();
  const [factorId, setFactorId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  useEffect(() => {
    browserDb().auth.mfa.listFactors().then(({ data }) => {
      const f = data?.totp.find((x) => x.status === "verified");
      if (f) setFactorId(f.id); else router.replace("/admin");
    });
  }, [router]);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!factorId) return;
    setPending(true); setError("");
    const code = String(new FormData(e.currentTarget).get("code")).replace(/\s/g, "");
    const { error } = await browserDb().auth.mfa.challengeAndVerify({ factorId, code });
    setPending(false);
    if (error) return setError("That code didn't work. Try the newest one.");
    router.replace("/admin"); router.refresh();
  }
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-5 px-6">
      <h1 className="font-display text-[32px] text-plum">Enter your code</h1>
      <p className="text-muted">Open your authenticator app and type the 6-digit code for The Velvet Bow.</p>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus aria-label="6-digit code" className="field text-center text-[28px] tracking-[.4em]" />
        {error && <p role="alert" className="text-alert">{error}</p>}
        <button disabled={pending || !factorId} className="btn btn-primary">{pending ? "Checking…" : "Continue"}</button>
      </form>
    </main>
  );
}

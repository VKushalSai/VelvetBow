"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { browserDb } from "@/lib/supabase/browser";

export function TwoStep({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const [setup, setSetup] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [error, setError] = useState("");
  if (enabled) return <p className="mt-2 text-[15px] text-ok">On. You&apos;ll be asked for a code from your authenticator app when you sign in.</p>;
  async function start() {
    setError("");
    const { data, error } = await browserDb().auth.mfa.enroll({ factorType: "totp", friendlyName: "The Velvet Bow" });
    if (error || !data) return setError("Couldn't start set-up. Try again.");
    setSetup({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  }
  async function verify(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!setup) return;
    const code = String(new FormData(e.currentTarget).get("code")).replace(/\s/g, "");
    const { error } = await browserDb().auth.mfa.challengeAndVerify({ factorId: setup.id, code });
    if (error) return setError("That code didn't match. Try the newest one.");
    router.refresh();
  }
  if (!setup) return (
    <>
      <p className="mt-1 text-[14px] text-muted">Recommended. After your password, you&apos;ll also enter a code from an app like Google Authenticator, so nobody else can get in with just your password.</p>
      {error && <p className="mt-2 text-alert">{error}</p>}
      <button onClick={start} className="btn btn-primary mt-3">Turn on</button>
    </>
  );
  return (
    <form onSubmit={verify} className="mt-3 flex flex-col items-center gap-3">
      <p className="text-[14px] text-muted">Scan this with your authenticator app, then type the code it shows.</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={setup.qr} alt="Set-up code for your authenticator app" width={180} height={180} />
      <p className="break-all text-center text-[12px] text-faint">Or enter this key: {setup.secret}</p>
      <input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required aria-label="6-digit code" className="field max-w-48 text-center text-[24px] tracking-[.3em]" />
      {error && <p className="text-alert">{error}</p>}
      <button className="btn btn-primary w-full">Confirm</button>
    </form>
  );
}

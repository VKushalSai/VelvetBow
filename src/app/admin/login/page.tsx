"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Image from "next/image";
import { browserDb } from "@/lib/supabase/browser";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState(params.get("error") === "not-owner" ? "This account isn't set up as an owner." : "");
  const [pending, setPending] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true); setError("");
    const f = new FormData(e.currentTarget);
    const { error } = await browserDb().auth.signInWithPassword({ email: String(f.get("email")), password: String(f.get("password")) });
    setPending(false);
    if (error) return setError("That email and password don't match.");
    router.replace("/admin");
    router.refresh();
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <label className="label">Email<input name="email" type="email" required autoComplete="username" className="field" /></label>
      <label className="label">Password<input name="password" type="password" required autoComplete="current-password" className="field" /></label>
      {error && <p role="alert" className="rounded-xl bg-alert-soft px-4 py-3 text-[15px] text-alert">{error}</p>}
      <button disabled={pending} className="btn btn-primary">{pending ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}

export default function Login() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <Image src="/images/logo.jpg" alt="The Velvet Bow" width={88} height={88} className="rounded-full" />
        <h1 className="font-display text-[32px] text-plum">Owner sign-in</h1>
      </div>
      <Suspense><LoginForm /></Suspense>
    </main>
  );
}

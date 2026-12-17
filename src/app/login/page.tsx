"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { logLoginAction } from "../activity-actions";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Confirmation link opened in another browser than the registration: the email is confirmed,
  // but the user has to sign in here to finish.
  // "link": the link from the email expired or was already used (/auth/confirm).
  const [confirmHint, setConfirmHint] = useState<"confirmation" | "link" | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const e = q.get("error");
    setConfirmHint(q.get("confirmed") === "1" || e === "confirmation" ? "confirmation" : e === "link" ? "link" : null);
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await createClient().auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) {
      setError(error.message);
      return;
    }
    const showReferral = await logLoginAction();
    if (showReferral) sessionStorage.setItem("bx_referral_popup", "1");
    // Return to the page that sent the user here (e.g. the newsletter confirmation link)
    const next = new URLSearchParams(window.location.search).get("next") ?? "";
    // Only one navigation: push and refresh together loaded the portal twice at the same time
    router.replace(next.startsWith("/") && !next.startsWith("//") ? next : "/portal");
  }

  return (
    <div className="card mx-auto max-w-md">
      <h1 className="mb-6 text-xl font-bold">Sign in</h1>
      {confirmHint && (
        <p className="mb-4 rounded bg-slate-100 p-3 text-sm text-slate-700">
          {confirmHint === "link"
            ? "This link has expired or was already used. If you have already confirmed your email address, simply sign in."
            : "Your email address is confirmed. You can now sign in."}
        </p>
      )}
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" className="input" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            className="input"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <p className="text-right text-sm">
          <Link href="/forgot-password" className="text-brand-600 underline">Forgot password?</Link>
        </p>
        {error && <p className="text-sm text-danger">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-slate-600">
        No account yet?{" "}
        <Link href="/signup" className="text-brand-600 underline">
          Request access
        </Link>
      </p>
    </div>
  );
}

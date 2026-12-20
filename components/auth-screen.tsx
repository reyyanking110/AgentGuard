"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, CheckCircle2, LockKeyhole, Mail, ShieldCheck, UserRound } from "lucide-react";
import { Logo } from "./ui";

export default function AuthScreen({
  onAuthenticated,
  loading = false,
  configurationError = false,
}: {
  onAuthenticated: () => void;
  loading?: boolean;
  configurationError?: boolean;
}) {
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-[#f6f7f9]"><div className="text-center"><Logo /><div className="mx-auto mt-6 h-5 w-5 animate-spin rounded-full border-2 border-guard-200 border-t-guard-700" /><p className="mt-3 text-xs text-slate-400">Verifying your secure session…</p></div></div>;
  }

  if (configurationError) {
    return <div className="flex min-h-screen items-center justify-center bg-[#f6f7f9] p-6"><div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-card"><Logo /><div className="mt-8 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><LockKeyhole size={21} /></div><h1 className="mt-5 text-2xl font-bold tracking-[-0.04em] text-ink">Connect your backend</h1><p className="mt-2 text-sm leading-6 text-slate-500">AgentGuard is not using demo data. Add a dedicated Supabase project and server configuration before signing in.</p><div className="mt-6 rounded-xl bg-slate-50 p-4 text-xs leading-6 text-slate-600"><p className="font-semibold text-ink">Required server environment</p><p className="mt-1 font-mono text-[11px]">NEXT_PUBLIC_SUPABASE_URL</p><p className="font-mono text-[11px]">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</p><p className="font-mono text-[11px]">SUPABASE_SERVICE_ROLE_KEY</p><p className="font-mono text-[11px]">AGENTGUARD_ENCRYPTION_KEY</p></div><p className="mt-5 text-xs leading-5 text-slate-400">The service-role key and encryption key must remain server-only. See .env.example and supabase/schema.sql.</p></div></div>;
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: mode, email, password, fullName: mode === "sign-up" ? fullName : undefined }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Authentication failed.");
      if (data.needsConfirmation) {
        setMessage("Check your email to confirm your account, then sign in.");
      } else {
        onAuthenticated();
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#14251b] p-4 sm:p-8">
      <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl overflow-hidden rounded-3xl bg-white shadow-float lg:grid-cols-2">
        <div className="relative hidden flex-col justify-between overflow-hidden bg-[#193c2b] p-10 text-white lg:flex">
          <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full border border-white/10" /><div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full border border-white/10" />
          <Logo light />
          <div className="relative"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-guard-300 text-guard-950"><ShieldCheck size={25} /></div><h1 className="mt-6 max-w-sm text-4xl font-bold leading-tight tracking-[-0.05em]">Your AI.<br />Under control.</h1><p className="mt-4 max-w-sm text-sm leading-6 text-white/55">A private control center for every agent, action, and approval.</p><div className="mt-8 space-y-3">{["Server-enforced permissions", "Encrypted integration credentials", "Plain-English activity logs"].map((item) => <div key={item} className="flex items-center gap-2 text-xs text-white/70"><CheckCircle2 size={15} className="text-guard-300" />{item}</div>)}</div></div>
          <p className="relative text-[10px] uppercase tracking-[0.18em] text-white/30">Privacy control center</p>
        </div>
        <div className="flex items-center justify-center p-6 sm:p-10"><div className="w-full max-w-sm"><div className="lg:hidden"><Logo /></div><h2 className="mt-8 text-2xl font-bold tracking-[-0.04em] text-ink lg:mt-0">{mode === "sign-in" ? "Welcome back" : "Create your workspace"}</h2><p className="mt-2 text-sm text-slate-500">{mode === "sign-in" ? "Sign in to your protected AgentGuard session." : "Start with a secure Supabase Auth account."}</p>
          <form onSubmit={submit} className="mt-7 space-y-4">
            {mode === "sign-up" && <label className="block text-xs font-semibold text-slate-600">Full name<div className="relative mt-2"><UserRound size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input required value={fullName} onChange={(event) => setFullName(event.target.value)} className="w-full rounded-lg border border-slate-200 py-3 pl-9 pr-3 text-xs font-normal outline-none focus:border-guard-400 focus:ring-2 focus:ring-guard-100" placeholder="Your name" /></div></label>}
            <label className="block text-xs font-semibold text-slate-600">Email<div className="relative mt-2"><Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="w-full rounded-lg border border-slate-200 py-3 pl-9 pr-3 text-xs font-normal outline-none focus:border-guard-400 focus:ring-2 focus:ring-guard-100" placeholder="you@example.com" /></div></label>
            <label className="block text-xs font-semibold text-slate-600">Password<input required minLength={8} type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-3 text-xs font-normal outline-none focus:border-guard-400 focus:ring-2 focus:ring-guard-100" placeholder="At least 8 characters" /></label>
            {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs leading-5 text-rose-700">{error}</p>}{message && <p role="status" className="rounded-lg bg-guard-50 p-3 text-xs leading-5 text-guard-800">{message}</p>}
            <button type="submit" disabled={busy} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-ink px-4 py-3 text-xs font-semibold text-white transition hover:bg-guard-900 disabled:opacity-60">{busy ? "Please wait…" : mode === "sign-in" ? "Sign in securely" : "Create account"}<ArrowRight size={15} /></button>
          </form>
          <div className="my-5 flex items-center gap-3 text-[10px] uppercase tracking-widest text-slate-300"><span className="h-px flex-1 bg-slate-200" />or<span className="h-px flex-1 bg-slate-200" /></div>
          <button type="button" onClick={() => window.location.assign("/api/auth/google")} className="w-full rounded-lg border border-slate-200 px-4 py-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50">Continue with Google</button>
          <p className="mt-3 text-center text-[10px] leading-4 text-slate-400">Google sign-in requires the provider to be enabled in Supabase.</p>
          <p className="mt-6 text-center text-xs text-slate-500">{mode === "sign-in" ? "New to AgentGuard?" : "Already have an account?"} <button type="button" onClick={() => { setMode(mode === "sign-in" ? "sign-up" : "sign-in"); setError(""); setMessage(""); }} className="font-semibold text-guard-700">{mode === "sign-in" ? "Create an account" : "Sign in"}</button></p>
        </div></div>
      </div>
    </div>
  );
}

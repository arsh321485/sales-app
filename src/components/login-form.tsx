"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChiLogo } from "@/components/chi/logo";

const field =
  "lp-field w-full min-h-11 px-3 text-[15px] outline-none focus:border-[var(--blue)]";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Login failed");
      setBusy(false);
      return;
    }
    const role = String(data.role ?? "");
    const next =
      role === "SuperAdmin"
        ? "/super"
        : role === "ProductAdmin" || role === "SalesManager"
          ? "/admin/overview"
          : "/check-in";
    router.replace(next);
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#FFF8F2] text-[var(--ink)]">
      <header className="lp-wrap flex items-center justify-between py-5">
        <Link href="/">
          <ChiLogo />
        </Link>
        <Link href="/signup" className="lp-nav">
          Create an account
        </Link>
      </header>

      <main className="lp-wrap flex min-h-[70vh] flex-col items-center justify-center pb-20">
        <div className="w-full max-w-md rounded-md border border-[#E7E2E3] bg-white p-8 shadow-[0_16px_40px_rgba(36,31,33,0.06)] sm:p-10">
          <h1
            className="text-[clamp(28px,4vw,36px)] font-bold leading-[1.1]"
            style={{ fontStretch: "118%" }}
          >
            Sign in
          </h1>
          <form onSubmit={onSubmit} className="mt-8 space-y-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Email</span>
              <input
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={field}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Password</span>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={field}
              />
            </label>
            {error ? <p className="text-sm text-[var(--red-flag)]">{error}</p> : null}
            <button
              type="submit"
              disabled={busy}
              className="lp-btn lp-btn-amber w-full disabled:opacity-60"
            >
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>
          <p className="mt-5 text-sm">
            <button type="button" className="font-semibold text-[var(--blue)]">
              Forgot password
            </button>
          </p>
          <p className="mt-6 border-t border-[#F0E8EA] pt-5 text-sm text-[#5C5557]">
            Sellers go to check-in. Product admins open Overview. Super admins open
            Super.
          </p>
          <ul className="mt-3 space-y-1 text-sm text-[#5C5557]">
            <li>
              Super admin:{" "}
              <Link href="/super" className="font-semibold text-[var(--blue)]">
                /super
              </Link>
            </li>
            <li>
              Product admin:{" "}
              <Link href="/admin/overview" className="font-semibold text-[var(--blue)]">
                /admin/overview
              </Link>
            </li>
          </ul>
        </div>
      </main>
    </div>
  );
}

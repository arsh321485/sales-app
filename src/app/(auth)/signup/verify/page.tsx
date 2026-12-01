"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthShell } from "@/components/chi/auth-shell";

const field =
  "lp-field w-full min-h-12 px-3 text-center text-2xl tracking-[0.35em] outline-none focus:border-[var(--blue)]";

export default function VerifyPage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [channel, setChannel] = useState<"email" | "sms">("email");

  useEffect(() => {
    setDevCode(sessionStorage.getItem("chi_dev_code"));
    const ch = sessionStorage.getItem("chi_verify_channel");
    if (ch === "sms" || ch === "email") setChannel(ch);
  }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/chi/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: fd.get("code") }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Verification failed");
      return;
    }
    sessionStorage.removeItem("chi_dev_code");
    router.push("/signup/products");
  }

  async function resend() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/chi/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resend: true, channel }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Could not resend");
      return;
    }
    if (data.devCode) {
      setDevCode(String(data.devCode));
      sessionStorage.setItem("chi_dev_code", String(data.devCode));
    }
  }

  return (
    <AuthShell step={2} rightLink={{ href: "/signup", label: "Change email or number" }}>
      <div className="mx-auto max-w-lg">
        <h1
          className="text-[clamp(28px,4vw,40px)] font-bold leading-[1.1]"
          style={{ fontStretch: "118%" }}
        >
          Verify it&apos;s you
        </h1>
        <p className="mt-3 text-[17px] text-[#5C5557]">
          We sent a 6-digit code to your {channel === "sms" ? "mobile number" : "email address"}.
        </p>

        <div
          role="group"
          aria-label="Verification channel"
          className="mt-6 inline-flex rounded-[3px] border border-[#E7E2E3] bg-white p-1"
        >
          {(
            [
              ["email", "Email"],
              ["sms", "SMS"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={channel === key}
              onClick={() => setChannel(key)}
              className={`min-h-10 rounded-[3px] px-4 text-sm font-semibold ${
                channel === key
                  ? "bg-[var(--ink)] text-white"
                  : "bg-transparent text-[#5C5557]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {devCode ? (
          <p className="mt-4 rounded-[3px] border border-[#F3DDB0] bg-[#FEF3DD] px-3 py-2 text-sm">
            Dev code: <strong className="tracking-widest">{devCode}</strong>
          </p>
        ) : null}

        <form onSubmit={onSubmit} className="mt-8 space-y-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">6-digit code</span>
            <input
              name="code"
              required
              maxLength={6}
              inputMode="numeric"
              pattern="[0-9]{6}"
              autoComplete="one-time-code"
              className={field}
            />
          </label>
          {error ? <p className="text-sm text-[var(--red-flag)]">{error}</p> : null}
          <button
            type="submit"
            disabled={busy}
            className="lp-btn lp-btn-amber w-full disabled:opacity-60"
          >
            {busy ? "Checking…" : "Verify and continue"}
          </button>
        </form>

        <div className="mt-5 flex flex-wrap gap-4 text-sm">
          <button
            type="button"
            disabled={busy}
            onClick={() => void resend()}
            className="font-semibold text-[var(--blue)] disabled:opacity-50"
          >
            Resend code
          </button>
          <Link href="/signup" className="font-semibold text-[#5C5557]">
            Change email or number
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}

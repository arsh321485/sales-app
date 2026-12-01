"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChiLogo } from "@/components/chi/logo";

const field =
  "lp-field w-full min-h-11 px-3 text-[15px] outline-none focus:border-[var(--blue)]";

const COUNTRIES = [
  "Bahrain",
  "Saudi Arabia",
  "United Arab Emirates",
  "Qatar",
  "Kuwait",
  "Oman",
  "India",
  "United Kingdom",
  "United States",
  "Netherlands",
  "Other",
];

export default function SignupPage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [channel, setChannel] = useState<"email" | "sms">("email");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/chi/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: fd.get("name"),
        email: fd.get("email"),
        phone: fd.get("phone"),
        country: fd.get("country"),
        password: fd.get("password"),
        verifyChannel: channel,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Could not create account");
      return;
    }
    if (data.devCode) {
      sessionStorage.setItem("chi_dev_code", String(data.devCode));
    }
    sessionStorage.setItem("chi_verify_channel", channel);
    router.push("/signup/verify");
  }

  return (
    <div className="min-h-screen bg-[#FFF8F2] text-[var(--ink)]">
      <header className="lp-wrap flex items-center justify-between py-5">
        <Link href="/">
          <ChiLogo />
        </Link>
        <Link href="/login" className="lp-nav">
          Sign in
        </Link>
      </header>

      <main className="lp-wrap grid gap-10 pb-20 pt-4 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:pt-10">
        <div className="flex flex-col gap-8">
          <div>
            <h1
              className="text-[clamp(32px,4vw,44px)] font-bold leading-[1.08]"
              style={{ fontStretch: "118%" }}
            >
              Sell our products. Get paid for every step you complete.
            </h1>
            <p className="mt-4 max-w-xl text-lg text-[#5C5557]">
              Anyone can join. We give you the training, the sales material and the leads
              workflow. You bring the effort.
            </p>
          </div>

          <ol className="m-0 flex list-none flex-col gap-4 p-0">
            {[
              [
                "1",
                "Create and verify your account",
                "Confirm with a code sent by email or SMS.",
              ],
              [
                "2",
                "Choose a product and train",
                "Short modules, then a quiz that unlocks selling.",
              ],
              [
                "3",
                "Sell and earn",
                "Follow the sales cycle. Each verified deliverable is paid.",
              ],
            ].map(([n, t, d]) => (
              <li
                key={n}
                className="flex gap-4 rounded-md border border-[#E7E2E3] bg-white p-5"
              >
                <span
                  aria-hidden
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--ink)] text-sm font-bold text-[var(--amber)]"
                  style={{ fontStretch: "118%" }}
                >
                  {n}
                </span>
                <div>
                  <div className="font-semibold text-[var(--ink)]">{t}</div>
                  <div className="mt-1 text-sm text-[#5C5557]">{d}</div>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="rounded-md border border-[#E7E2E3] bg-white p-7 shadow-[0_16px_40px_rgba(36,31,33,0.06)] sm:p-9">
          <h2 className="text-2xl font-bold">Create your account</h2>
          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Full name</span>
              <input name="name" required autoComplete="name" className={field} />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Email</span>
              <input
                name="email"
                type="email"
                required
                autoComplete="email"
                className={field}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Mobile number</span>
              <input
                name="phone"
                type="tel"
                autoComplete="tel"
                placeholder="+973 …"
                className={field}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Country</span>
              <select name="country" required defaultValue="" className={field}>
                <option value="" disabled>
                  Select
                </option>
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Password</span>
              <input
                name="password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                className={field}
              />
            </label>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Send my verification code by</legend>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["email", "Email"],
                    ["sms", "SMS to my mobile"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={channel === key}
                    onClick={() => setChannel(key)}
                    className={`min-h-11 rounded-[3px] border px-4 text-sm font-semibold ${
                      channel === key
                        ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                        : "border-[#D4CDCF] bg-white text-[var(--ink)]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>

            {error ? <p className="text-sm text-[var(--red-flag)]">{error}</p> : null}

            <button
              type="submit"
              disabled={busy}
              className="lp-btn lp-btn-amber w-full disabled:opacity-60"
            >
              {busy ? "Creating…" : "Continue"}
            </button>
          </form>
          <p className="mt-5 text-sm text-[#7A7275]">
            Free to join. You are paid per verified deliverable, as shown on your Earnings
            page.
          </p>
        </div>
      </main>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChiLogo } from "@/components/chi/logo";

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function CheckInClient({ name }: { name: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  const firstName = name.split(" ")[0] || name;

  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const hour = now?.getHours() ?? 12;
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const dateLabel =
    now?.toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
    }) ?? "";
  const timeLabel = now
    ? `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
    : "--:--:--";

  async function checkIn() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/chi/check-in", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Check-in failed");
      return;
    }
    router.replace("/today");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#FFF8F2] text-[var(--ink)]">
      <header className="lp-wrap flex items-center justify-between py-5">
        <ChiLogo />
        <button
          type="button"
          className="lp-nav"
          onClick={async () => {
            await fetch("/api/auth/logout", { method: "POST" });
            router.replace("/login");
          }}
        >
          Sign out
        </button>
      </header>

      <main className="lp-wrap flex min-h-[70vh] flex-col items-center justify-center pb-20">
        <div className="w-full max-w-xl rounded-md border border-[#E7E2E3] bg-white p-10 text-center shadow-[0_24px_48px_rgba(36,31,33,0.08)]">
          <h1
            className="text-[clamp(28px,4vw,40px)] font-bold leading-[1.1]"
            style={{ fontStretch: "118%" }}
          >
            {greeting}, {firstName}
          </h1>
          <p className="mt-2 text-[17px] text-[#5C5557]">{dateLabel}</p>
          <p
            className="mt-6 text-[48px] font-bold tabular-nums tracking-tight text-[var(--ink)]"
            style={{ fontStretch: "118%" }}
            aria-live="polite"
          >
            {timeLabel}
          </p>

          <p className="mx-auto mt-6 max-w-md text-[15px] text-[#5C5557]">
            Your working time is recorded from check-in until you check out. customerchi.com
            opens once you check in.
          </p>

          {error ? (
            <p className="mt-4 text-sm text-[var(--red-flag)]">{error}</p>
          ) : null}

          <button
            type="button"
            disabled={busy}
            onClick={() => void checkIn()}
            className="lp-btn lp-btn-amber mt-8 w-full max-w-xs disabled:opacity-60"
          >
            {busy ? "Recording…" : "Check in"}
          </button>

          <div className="mt-8 border-t border-[#F0E8EA] pt-5 text-sm text-[#7A7275]">
            <div className="font-semibold text-[#5C5557]">Last session</div>
            <div className="mt-1">Check in to start recording today&apos;s time.</div>
          </div>
        </div>

        <p className="mt-6 text-sm text-[#7A7275]">
          Already checked in?{" "}
          <Link href="/today" className="font-semibold text-[var(--blue)]">
            Go to Today
          </Link>
        </p>
      </main>
    </div>
  );
}

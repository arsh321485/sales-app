"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function SellerTopBar({
  prospectsThisWeek,
  worked,
  checkedInAt,
}: {
  prospectsThisWeek: number;
  worked: number;
  checkedInAt: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const notStarted = Math.max(0, prospectsThisWeek - worked);

  async function checkOut() {
    setBusy(true);
    await fetch("/api/chi/check-in", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "checkout" }),
    }).catch(() => null);
    setBusy(false);
    router.replace("/check-in");
    router.refresh();
  }

  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[3px] border border-[#E7E2E3] bg-white px-4 py-3 text-sm">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="font-semibold text-[var(--ink)]">Prospects this week</span>
        <span
          className="text-2xl font-bold tabular-nums text-[var(--blue)]"
          style={{ fontStretch: "118%" }}
        >
          {prospectsThisWeek}
        </span>
        <span className="text-[#5C5557]">shared with you</span>
        <span className="text-[#7A7275]">
          {worked} worked · {notStarted} not started
        </span>
      </div>
      <div className="flex items-center gap-3">
        {checkedInAt ? (
          <span className="text-[#5C5557]">
            Checked in at{" "}
            {new Date(checkedInAt).toLocaleTimeString("en-GB", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        ) : null}
        <button
          type="button"
          disabled={busy}
          onClick={() => void checkOut()}
          className="lp-btn lp-btn-ghost !min-h-9 !px-3 text-sm disabled:opacity-50"
        >
          {busy ? "…" : "Check out"}
        </button>
      </div>
    </div>
  );
}

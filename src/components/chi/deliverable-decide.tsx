"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function DeliverableDecide({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function decide(decision: "approved" | "rejected") {
    setBusy(true);
    await fetch("/api/chi/deliverables/decide", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, decision }),
    });
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="flex gap-2">
      <button
        type="button"
        disabled={busy}
        onClick={() => void decide("approved")}
        className="rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
      >
        Approve
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => void decide("rejected")}
        className="rounded-full bg-[var(--red-flag)] px-3 py-1.5 text-xs font-semibold text-white"
      >
        Reject
      </button>
    </div>
  );
}

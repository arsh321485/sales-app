"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Spinner } from "@/components/chi/busy-button";

export function DeliverableDecide({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"approved" | "rejected" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function decide(decision: "approved" | "rejected") {
    setBusy(decision);
    setError(null);
    const res = await fetch("/api/chi/deliverables/decide", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, decision }),
    });
    setBusy(null);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Could not save decision");
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-2">
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void decide("approved")}
          className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
        >
          {busy === "approved" ? <Spinner className="h-3 w-3" /> : null}
          {busy === "approved" ? "Approving…" : "Approve"}
        </button>
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void decide("rejected")}
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--red-flag)] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
        >
          {busy === "rejected" ? <Spinner className="h-3 w-3" /> : null}
          {busy === "rejected" ? "Rejecting…" : "Reject"}
        </button>
      </div>
      {error ? <p className="text-xs text-[var(--red-flag)]">{error}</p> : null}
    </div>
  );
}

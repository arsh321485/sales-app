"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Batch = {
  id: string;
  label: string;
  status: string;
  provider: string | null;
  providerRef: string | null;
  totalUsd: number;
  sellerCount: number;
  errorDetail: string | null;
  createdAt: string;
  paidAt: string | null;
};

type Pending = {
  id: string;
  type: string;
  amountUsd: number;
  status: string;
  sellerName: string;
  kyuStatus: string;
};

export function PayoutsManager({
  batches,
  pending,
}: {
  batches: Batch[];
  pending: Pending[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/chi/payouts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "run" }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    setMsg(
      data.error
        ? `Batch ${data.batchId ?? ""} · ${data.error}`
        : `Batch ${data.batchId} · ${data.status} · $${data.totalUsd}`,
    );
    router.refresh();
  }

  async function markPaid(batchId: string) {
    setBusy(true);
    await fetch("/api/chi/payouts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_paid", batchId }),
    });
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="rounded-md border border-[#E7E2E3] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold">Run payout batch</h2>
            <p className="text-sm text-[#5C5557]">
              {pending.filter((p) => p.status === "approved").length} approved ·{" "}
              {pending.filter((p) => p.status === "on_hold_kyu").length} on hold (KYU)
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void run()}
            className="lp-btn lp-btn-amber disabled:opacity-50"
          >
            {busy ? "Running…" : "Pay approved now"}
          </button>
        </div>
        {msg ? <p className="mt-3 text-sm text-[var(--blue)]">{msg}</p> : null}
      </div>

      <section className="rounded-md border border-[#E7E2E3] bg-white p-5">
        <h2 className="font-bold">Pending deliverables</h2>
        <ul className="mt-3 divide-y divide-[#F0E8EA] text-sm">
          {pending.map((p) => (
            <li key={p.id} className="flex justify-between gap-3 py-2">
              <span>
                {p.sellerName} · {p.type.replace(/_/g, " ")} · KYU {p.kyuStatus}
              </span>
              <span className="font-semibold">
                ${p.amountUsd} · {p.status}
              </span>
            </li>
          ))}
          {pending.length === 0 ? (
            <li className="py-2 text-[#5C5557]">Nothing pending.</li>
          ) : null}
        </ul>
      </section>

      <section className="rounded-md border border-[#E7E2E3] bg-white p-5">
        <h2 className="font-bold">Batches</h2>
        <ul className="mt-3 space-y-3">
          {batches.map((b) => (
            <li
              key={b.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-[3px] border border-[#F0E8EA] px-3 py-3"
            >
              <div>
                <p className="font-semibold">
                  {b.label} · ${b.totalUsd} · {b.sellerCount} sellers
                </p>
                <p className="text-sm text-[#5C5557]">
                  {b.status} · {b.provider || "—"}
                  {b.providerRef ? ` · ${b.providerRef}` : ""}
                </p>
                {b.errorDetail ? (
                  <p className="text-sm text-[var(--red-flag)]">{b.errorDetail}</p>
                ) : null}
              </div>
              {b.status === "processing" ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void markPaid(b.id)}
                  className="lp-btn lp-btn-ink !min-h-9 !px-3 text-sm"
                >
                  Mark paid
                </button>
              ) : null}
            </li>
          ))}
          {batches.length === 0 ? (
            <li className="text-sm text-[#5C5557]">No batches yet.</li>
          ) : null}
        </ul>
      </section>
    </div>
  );
}

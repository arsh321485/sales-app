"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BusyLink } from "@/components/chi/busy-button";
import { Pill } from "@/components/chi/admin-ui";

export type SellerManageRow = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  kyuStatus: string;
  products: string[];
  checkedInToday: boolean;
  tasks: string;
  prospects: number;
  calls: number;
  demos: number;
  signups: number;
};

function kyuTone(status: string): "ok" | "warn" | "danger" | "neutral" {
  if (status === "verified") return "ok";
  if (status === "action_needed" || status === "reverify_due") return "danger";
  if (status === "submitted" || status === "under_review") return "warn";
  return "neutral";
}

export function SellerManager({ rows }: { rows: SellerManageRow[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function setActive(id: string, isActive: boolean) {
    setBusyId(id);
    setError(null);
    const res = await fetch(`/api/admin/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive }),
    });
    const data = await res.json().catch(() => ({}));
    setBusyId(null);
    if (!res.ok) {
      setError(data.error || "Could not update seller");
      return;
    }
    router.refresh();
  }

  return (
    <div>
      {error ? (
        <p className="mb-3 text-sm font-semibold text-[var(--red-flag)]">{error}</p>
      ) : null}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead className="text-[11px] uppercase tracking-wide text-[#7A7275]">
            <tr>
              <th className="pb-2 pr-3">Seller</th>
              <th className="pb-2 pr-3">Products</th>
              <th className="pb-2 pr-3">KYU</th>
              <th className="pb-2 pr-3">Today</th>
              <th className="pb-2 pr-3">Tasks</th>
              <th className="pb-2 pr-3">Prospects</th>
              <th className="pb-2 pr-3">Calls</th>
              <th className="pb-2 pr-3">Demos</th>
              <th className="pb-2 pr-3">Sign ups</th>
              <th className="pb-2">Access</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0E8EA]">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-6 text-center text-[#5C5557]">
                  No sellers match this view.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} className={r.isActive ? "" : "opacity-60"}>
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold">{r.name}</p>
                    <p className="text-xs text-[#7A7275]">{r.email}</p>
                  </td>
                  <td className="py-2.5 pr-3 text-[#5C5557]">
                    {r.products.join(", ") || "—"}
                  </td>
                  <td className="py-2.5 pr-3">
                    <Pill tone={kyuTone(r.kyuStatus)}>
                      {r.kyuStatus.replace(/_/g, " ")}
                    </Pill>
                  </td>
                  <td className="py-2.5 pr-3">
                    {r.checkedInToday ? (
                      <Pill tone="ok">Checked in</Pill>
                    ) : (
                      <Pill tone="warn">Not yet</Pill>
                    )}
                  </td>
                  <td className="py-2.5 pr-3 tabular-nums">{r.tasks}</td>
                  <td className="py-2.5 pr-3 tabular-nums">{r.prospects}</td>
                  <td className="py-2.5 pr-3 tabular-nums">{r.calls}</td>
                  <td className="py-2.5 pr-3 tabular-nums">{r.demos}</td>
                  <td className="py-2.5 pr-3 tabular-nums">{r.signups}</td>
                  <td className="py-2.5">
                    <BusyLink
                      busy={busyId === r.id}
                      busyLabel="Saving…"
                      label={r.isActive ? "Deactivate" : "Activate"}
                      className={`text-sm font-semibold ${
                        r.isActive ? "text-[var(--red-flag)]" : "text-[var(--blue)]"
                      }`}
                      onClick={() => void setActive(r.id, !r.isActive)}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

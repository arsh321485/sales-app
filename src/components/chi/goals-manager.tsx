"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { GOAL_METRICS, metricLabel } from "@/lib/seller-progress";
import { BusyButton, BusyLink } from "@/components/chi/busy-button";

type Goal = {
  id: string;
  name: string;
  metric: string;
  target: number;
  period: string;
  isActive: boolean;
  productId: string | null;
  sellerId: string | null;
};

export function GoalsManager({
  initial,
  products,
  sellers,
}: {
  initial: Goal[];
  products: { id: string; name: string }[];
  sellers: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toggling, setToggling] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    metric: "prospects_worked",
    target: "20",
    period: "week",
    productId: "",
    sellerId: "",
  });

  async function create() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/admin/chi/goals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        target: Math.max(1, Number(form.target) || 1),
        productId: form.productId || null,
        sellerId: form.sellerId || null,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error || "Could not save goal");
      return;
    }
    setForm({ ...form, name: "" });
    router.refresh();
  }

  async function toggle(id: string, isActive: boolean) {
    setToggling(id);
    setError(null);
    try {
      const res = await fetch("/api/admin/chi/goals", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, isActive }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Could not update goal");
      } else {
        router.refresh();
      }
    } catch {
      setError("Network error — try again");
    }
    setToggling(null);
  }

  const sellerName = (id: string | null) =>
    id ? sellers.find((s) => s.id === id)?.name ?? "Seller" : "All sellers";

  return (
    <div className="space-y-6">
      <div className="rounded-md border border-[#E7E2E3] bg-white p-5">
        <h2 className="font-bold">Add goal</h2>
        <p className="mt-1 text-sm text-[#5C5557]">
          Day goals feed Today and can be pushed into a seller&apos;s day plan.
          Week goals show under This week on Today.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <input
            className="lp-field sm:col-span-2"
            placeholder="Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <select
            className="lp-field"
            value={form.metric}
            onChange={(e) => setForm({ ...form, metric: e.target.value })}
          >
            {GOAL_METRICS.map((m) => (
              <option key={m} value={m}>
                {metricLabel(m)}
              </option>
            ))}
          </select>
          <input
            className="lp-field"
            type="number"
            inputMode="numeric"
            min={1}
            placeholder="Target"
            value={form.target}
            onChange={(e) => setForm({ ...form, target: e.target.value })}
          />
          <select
            className="lp-field"
            value={form.period}
            onChange={(e) => setForm({ ...form, period: e.target.value })}
          >
            <option value="day">day</option>
            <option value="week">week</option>
          </select>
          <select
            className="lp-field"
            value={form.productId}
            onChange={(e) => setForm({ ...form, productId: e.target.value })}
          >
            <option value="">All products</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            className="lp-field"
            value={form.sellerId}
            onChange={(e) => setForm({ ...form, sellerId: e.target.value })}
          >
            <option value="">All sellers</option>
            {sellers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        {error ? (
          <p className="mt-3 text-sm font-semibold text-[var(--red-flag)]">{error}</p>
        ) : null}
        <BusyButton
          busy={busy}
          idleLabel="Save goal"
          busyLabel="Saving…"
          disabled={!form.name.trim()}
          className="lp-btn lp-btn-amber mt-4"
          onClick={() => void create()}
        />
      </div>

      <ul className="space-y-2">
        {initial.map((g) => (
          <li
            key={g.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#E7E2E3] bg-white px-4 py-3"
          >
            <div>
              <p className="font-semibold">{g.name}</p>
              <p className="text-sm text-[#5C5557]">
                {metricLabel(g.metric)} · {g.target}/{g.period} ·{" "}
                {sellerName(g.sellerId)}
              </p>
            </div>
            <BusyLink
              busy={toggling === g.id}
              label={g.isActive ? "Pause" : "Activate"}
              busyLabel={g.isActive ? "Pausing…" : "Activating…"}
              onClick={() => void toggle(g.id, !g.isActive)}
            />
          </li>
        ))}
        {initial.length === 0 ? (
          <li className="text-sm text-[#5C5557]">No goals yet.</li>
        ) : null}
      </ul>
    </div>
  );
}

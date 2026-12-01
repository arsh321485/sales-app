"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { GOAL_METRICS, metricLabel } from "@/lib/seller-progress";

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
  const [form, setForm] = useState({
    name: "",
    metric: "prospects_worked",
    target: 20,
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
    await fetch("/api/admin/chi/goals", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isActive }),
    });
    router.refresh();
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
            min={1}
            value={form.target}
            onChange={(e) => setForm({ ...form, target: Number(e.target.value) })}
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
        <button
          type="button"
          disabled={busy || !form.name}
          onClick={() => void create()}
          className="lp-btn lp-btn-amber mt-4 disabled:opacity-50"
        >
          Save goal
        </button>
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
            <button
              type="button"
              className="text-sm font-semibold text-[var(--blue)]"
              onClick={() => void toggle(g.id, !g.isActive)}
            >
              {g.isActive ? "Pause" : "Activate"}
            </button>
          </li>
        ))}
        {initial.length === 0 ? (
          <li className="text-sm text-[#5C5557]">No goals yet.</li>
        ) : null}
      </ul>
    </div>
  );
}

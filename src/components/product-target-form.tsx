"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const field =
  "w-full rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm";
const btn =
  "rounded-md bg-[var(--accent)] px-3 py-2 text-sm font-medium text-white disabled:opacity-60";

export function ProductTargetForm({
  productId,
  year,
}: {
  productId: string;
  year: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/targets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId,
        year: Number(fd.get("year")) || year,
        periodType: String(fd.get("periodType") || "annual"),
        quarter: fd.get("quarter") || null,
        month: fd.get("month") || null,
        amount: Number(fd.get("amount")),
        currency: String(fd.get("currency") || "INR"),
        scopeType: "product",
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Could not save target");
      return;
    }
    e.currentTarget.reset();
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <label className="text-sm">
        <span className="mb-1 block text-[var(--muted)]">Period</span>
        <select name="periodType" className={field} defaultValue="annual">
          <option value="annual">Annual</option>
          <option value="quarterly">Quarterly</option>
          <option value="monthly">Monthly</option>
        </select>
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-[var(--muted)]">Year</span>
        <input name="year" type="number" className={field} defaultValue={year} required />
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-[var(--muted)]">Quarter (optional)</span>
        <input name="quarter" type="number" min={1} max={4} className={field} />
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-[var(--muted)]">Month (optional)</span>
        <input name="month" type="number" min={1} max={12} className={field} />
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-[var(--muted)]">Amount</span>
        <input name="amount" type="number" step="0.01" className={field} required />
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-[var(--muted)]">Currency</span>
        <input name="currency" className={field} defaultValue="INR" />
      </label>
      <div className="flex items-end">
        <button type="submit" disabled={busy} className={btn}>
          {busy ? "Saving…" : "Add target"}
        </button>
      </div>
      {error ? (
        <p className="sm:col-span-2 lg:col-span-4 text-sm text-rose-700">{error}</p>
      ) : null}
    </form>
  );
}

export function DeleteTargetButton({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function remove() {
    if (!window.confirm("Delete this target?")) return;
    setBusy(true);
    await fetch(`/api/targets?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    setBusy(false);
    router.refresh();
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void remove()}
      className="text-xs text-rose-700 hover:underline disabled:opacity-60"
    >
      Delete
    </button>
  );
}

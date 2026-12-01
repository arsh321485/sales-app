"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Row = {
  id: string;
  name: string;
  status: string;
  productId: string;
  productName: string;
};

export function CampaignsManager({
  initial,
  products,
}: {
  initial: Row[];
  products: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    name: "",
    productId: products[0]?.id ?? "",
    status: "Active",
  });

  async function create() {
    setBusy(true);
    await fetch("/api/admin/chi/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setBusy(false);
    setForm({ ...form, name: "" });
    router.refresh();
  }

  async function setStatus(id: string, status: string) {
    await fetch("/api/admin/chi/campaigns", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="rounded-md border border-[#E7E2E3] bg-white p-5">
        <h2 className="font-bold">New campaign</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <input
            className="lp-field"
            placeholder="Campaign name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <select
            className="lp-field"
            value={form.productId}
            onChange={(e) => setForm({ ...form, productId: e.target.value })}
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={busy || !form.name || !form.productId}
            onClick={() => void create()}
            className="lp-btn lp-btn-amber disabled:opacity-50"
          >
            Create
          </button>
        </div>
      </div>

      <ul className="space-y-2">
        {initial.map((c) => (
          <li
            key={c.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#E7E2E3] bg-white px-4 py-3"
          >
            <div>
              <p className="font-semibold">{c.name}</p>
              <p className="text-sm text-[#5C5557]">
                {c.productName} · {c.status}
              </p>
            </div>
            <div className="flex gap-2">
              {["Active", "Paused", "Done"].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void setStatus(c.id, s)}
                  className={`rounded-[3px] px-3 py-1.5 text-xs font-semibold ${
                    c.status === s
                      ? "bg-[var(--ink)] text-white"
                      : "border border-[#D4CDCF]"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </li>
        ))}
        {initial.length === 0 ? (
          <li className="text-sm text-[#5C5557]">No campaigns yet.</li>
        ) : null}
      </ul>
    </div>
  );
}

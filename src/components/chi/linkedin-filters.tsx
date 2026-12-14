"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BusyButton, BusyLink } from "@/components/chi/busy-button";
import { FILTER_KINDS, filterKindLabel } from "@/lib/linkedin";

type FilterRow = {
  id: string;
  productId: string;
  kind: string;
  value: string;
};

export function LinkedInFiltersManager({
  products,
  initial,
  selectedProductId,
}: {
  products: { id: string; code: string; name: string }[];
  initial: FilterRow[];
  selectedProductId: string;
}) {
  const router = useRouter();
  const [productId, setProductId] = useState(
    selectedProductId || products[0]?.id || "",
  );
  const [kind, setKind] = useState<string>("title");
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const rows = initial.filter((f) => f.productId === productId);

  async function add() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/linkedin/filters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, kind, value }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error || "Could not add filter");
      else {
        setValue("");
        router.refresh();
      }
    } catch {
      setError("Network error");
    }
    setBusy(false);
  }

  async function remove(id: string) {
    setDeleting(id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/linkedin/filters?id=${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Could not delete");
      } else router.refresh();
    } catch {
      setError("Network error");
    }
    setDeleting(null);
  }

  function switchProduct(id: string) {
    setProductId(id);
    router.push(`/admin/linkedin/filters?product=${id}`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {products.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => switchProduct(p.id)}
            className={
              productId === p.id
                ? "rounded-full bg-[#E7E2E3] px-3 py-1.5 text-sm font-semibold text-[var(--ink)] ring-1 ring-[#C9C2C4]"
                : "rounded-full border border-[#D4CDCF] px-3 py-1.5 text-sm"
            }
          >
            {p.code}
          </button>
        ))}
      </div>

      <div className="rounded-md border border-[#E7E2E3] bg-white p-5">
        <h2 className="font-bold">Add filter</h2>
        <p className="mt-1 text-sm text-[#5C5557]">
          Titles, synonyms, industries and exclusions used when GPT scores
          research intake.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <select
            className="lp-field"
            value={kind}
            onChange={(e) => setKind(e.target.value)}
          >
            {FILTER_KINDS.map((k) => (
              <option key={k} value={k}>
                {filterKindLabel(k)}
              </option>
            ))}
          </select>
          <input
            className="lp-field sm:col-span-2"
            placeholder="Value (e.g. CISO, FinTech, India)"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </div>
        {error ? (
          <p className="mt-2 text-sm font-semibold text-[var(--red-flag)]">
            {error}
          </p>
        ) : null}
        <BusyButton
          busy={busy}
          idleLabel="Add"
          busyLabel="Saving…"
          disabled={!value.trim() || !productId}
          className="lp-btn lp-btn-amber mt-3"
          onClick={() => void add()}
        />
      </div>

      <ul className="space-y-2">
        {FILTER_KINDS.map((k) => {
          const group = rows.filter((r) => r.kind === k);
          if (!group.length) return null;
          return (
            <li
              key={k}
              className="rounded-md border border-[#E7E2E3] bg-white px-4 py-3"
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-[#7A7275]">
                {filterKindLabel(k)}
              </p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {group.map((f) => (
                  <li
                    key={f.id}
                    className="inline-flex items-center gap-2 rounded-[3px] border border-[#E7E2E3] px-2 py-1 text-sm"
                  >
                    {f.value}
                    <BusyLink
                      busy={deleting === f.id}
                      label="×"
                      busyLabel="…"
                      className="text-sm font-semibold text-[var(--red-flag)]"
                      onClick={() => void remove(f.id)}
                    />
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
        {rows.length === 0 ? (
          <li className="text-sm text-[#5C5557]">
            No filters for this product yet. Add target titles to improve GPT
            scoring.
          </li>
        ) : null}
      </ul>
    </div>
  );
}

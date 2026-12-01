"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

const REGIONS = [
  "Bahrain",
  "Saudi Arabia",
  "United Arab Emirates",
  "Qatar",
  "Kuwait",
  "Oman",
  "India",
  "United Kingdom",
] as const;

type Product = {
  id: string;
  name: string;
  code: string;
  slug: string | null;
  oneLiner?: string | null;
  industries?: string | null;
  companySize?: string | null;
  buyerTitles?: string | null;
};

function initials(name: string) {
  return name
    .replace(/[^a-zA-Z0-9@.]/g, "")
    .split(/[.@]/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("")
    .slice(0, 2);
}

const CHIP_COLORS = ["#F8AC1B", "#FADCEB", "#CCD7EE", "#F9C9B0", "#E58FB7", "#F2ECE6"];

export function ChooseProductsForm({ products }: { products: Product[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [regions, setRegions] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const colorById = useMemo(() => {
    const map: Record<string, string> = {};
    products.forEach((p, i) => {
      map[p.id] = CHIP_COLORS[i % CHIP_COLORS.length];
    });
    return map;
  }, [products]);

  function toggleProduct(id: string) {
    setSelected((prev) => {
      if (prev.includes(id)) {
        setRegions((r) => {
          const next = { ...r };
          delete next[id];
          return next;
        });
        return prev.filter((x) => x !== id);
      }
      setRegions((r) => ({ ...r, [id]: r[id] ?? [] }));
      return [...prev, id];
    });
  }

  function toggleRegion(productId: string, country: string) {
    setRegions((prev) => {
      const cur = prev[productId] ?? [];
      const next = cur.includes(country)
        ? cur.filter((c) => c !== country)
        : [...cur, country];
      return { ...prev, [productId]: next };
    });
  }

  async function submit() {
    if (selected.length === 0) return;
    const missing = selected.find((id) => !(regions[id]?.length > 0));
    if (missing) {
      setError("Select at least one country for each chosen product.");
      return;
    }
    setBusy(true);
    setError(null);
    const res = await fetch("/api/chi/choose-products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productIds: selected,
        regionsByProduct: regions,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Could not save");
      return;
    }
    router.push("/training");
  }

  return (
    <div className="mt-8 space-y-4">
      {products.length === 0 ? (
        <p className="text-sm text-[#5C5557]">
          No products configured yet. Ask a super admin to add products.
        </p>
      ) : (
        <ul className="space-y-4">
          {products.map((p) => {
            const on = selected.includes(p.id);
            const chosen = regions[p.id] ?? [];
            return (
              <li
                key={p.id}
                className={`rounded-md border bg-white p-5 transition ${
                  on ? "border-[var(--blue)] shadow-[0_8px_24px_rgba(29,77,163,0.12)]" : "border-[#E7E2E3]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleProduct(p.id)}
                  className="flex w-full items-start gap-4 text-left"
                >
                  <span
                    aria-hidden
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-[var(--ink)]"
                    style={{ background: colorById[p.id] }}
                  >
                    {initials(p.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-semibold">{p.name}</span>
                    <span className="mt-1 block text-sm text-[#5C5557]">
                      {p.oneLiner ||
                        `[One-line statement of what ${p.name} does]`}
                    </span>
                  </span>
                  <span
                    className={`mt-1 rounded-[3px] px-2.5 py-1 text-xs font-semibold ${
                      on
                        ? "bg-[var(--blue)] text-white"
                        : "bg-[#FEF3DD] text-[#8A5A00]"
                    }`}
                  >
                    {on ? "Selected" : "Select"}
                  </span>
                </button>

                <div className="mt-4 grid gap-3 border-t border-[#F0E8EA] pt-4 text-sm sm:grid-cols-3">
                  <div>
                    <div className="font-semibold text-[#5C5557]">Industries</div>
                    <div className="mt-1 text-[var(--ink)]">
                      {p.industries || "[Industries]"}
                    </div>
                  </div>
                  <div>
                    <div className="font-semibold text-[#5C5557]">Size</div>
                    <div className="mt-1 text-[var(--ink)]">
                      {p.companySize || "[Company size]"}
                    </div>
                  </div>
                  <div>
                    <div className="font-semibold text-[#5C5557]">Buyer</div>
                    <div className="mt-1 text-[var(--ink)]">
                      {p.buyerTitles || "[Job titles]"}
                    </div>
                  </div>
                </div>

                {on ? (
                  <div className="mt-4">
                    <div className="text-sm font-semibold text-[var(--ink)]">
                      Regions · countries you will sell in
                    </div>
                    {chosen.length ? (
                      <div className="mt-1 text-sm text-[#5C5557]">
                        {chosen.join(", ")}
                      </div>
                    ) : (
                      <div className="mt-1 text-sm text-[#7A7275]">Select countries</div>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {REGIONS.map((c) => {
                        const active = chosen.includes(c);
                        return (
                          <button
                            key={c}
                            type="button"
                            onClick={() => toggleRegion(p.id, c)}
                            className={`min-h-9 rounded-[3px] border px-3 text-sm font-medium ${
                              active
                                ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                                : "border-[#D4CDCF] bg-white text-[var(--ink)]"
                            }`}
                          >
                            {c}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {error ? <p className="text-sm text-[var(--red-flag)]">{error}</p> : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E7E2E3] pt-5">
        <span className="text-sm text-[#5C5557]">
          {selected.length} product{selected.length === 1 ? "" : "s"} selected
        </span>
        <button
          type="button"
          disabled={busy || selected.length === 0}
          onClick={() => void submit()}
          className="lp-btn lp-btn-amber disabled:opacity-50"
        >
          {busy ? "Saving…" : "Start training"}
        </button>
      </div>
    </div>
  );
}

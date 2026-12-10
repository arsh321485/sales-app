"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BusyButton } from "@/components/chi/busy-button";

/** Create a new sellable product (managers). */
export function ProductCreateForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    code: "",
    slug: "",
    tagline: "",
  });

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          code: form.code.trim().toUpperCase(),
          prefix: form.code.trim().toUpperCase(),
          slug: form.slug.trim() || null,
          tagline: form.tagline.trim() || null,
          seedTraining: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not create product");
        setBusy(false);
        return;
      }
      setForm({ name: "", code: "", slug: "", tagline: "" });
      router.push(`/admin/products?product=${data.id}`);
      router.refresh();
    } catch {
      setError("Network error — try again");
    }
    setBusy(false);
  }

  return (
    <div className="rounded-md border border-dashed border-[#D4CDCF] bg-[#FAF7F8] p-5">
      <h3 className="font-bold">Add a new product</h3>
      <p className="mt-1 text-sm text-[#5C5557]">
        Creates the product, default training modules, and (for product admins)
        assigns it to you.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <input
          className="lp-field"
          placeholder="Name (e.g. VaptFix)"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <input
          className="lp-field"
          placeholder="Code (e.g. VF)"
          maxLength={8}
          value={form.code}
          onChange={(e) =>
            setForm({ ...form, code: e.target.value.toUpperCase() })
          }
        />
        <input
          className="lp-field"
          placeholder="Slug / domain (e.g. vaptfix.ai)"
          value={form.slug}
          onChange={(e) => setForm({ ...form, slug: e.target.value })}
        />
        <input
          className="lp-field"
          placeholder="Tagline (optional)"
          value={form.tagline}
          onChange={(e) => setForm({ ...form, tagline: e.target.value })}
        />
      </div>
      {error ? (
        <p className="mt-2 text-sm font-semibold text-[var(--red-flag)]">{error}</p>
      ) : null}
      <BusyButton
        busy={busy}
        idleLabel="Create product"
        busyLabel="Creating…"
        disabled={!form.name.trim() || !form.code.trim()}
        className="lp-btn lp-btn-amber mt-3"
        onClick={() => void create()}
      />
    </div>
  );
}

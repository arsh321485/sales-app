"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { RESOURCE_TYPES } from "@/lib/constants";
import { BusyButton, BusyLink } from "@/components/chi/busy-button";

export type KitItem = {
  id: string;
  title: string;
  resourceType: string;
  sharePointUrl: string;
  isActive: boolean;
};

export function KitManager({
  productId,
  items,
}: {
  productId: string;
  items: KitItem[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [rowBusy, setRowBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    resourceType: "Proposal" as string,
    title: "",
    sharePointUrl: "",
  });

  async function add() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/admin/resources", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, ...form }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error || "Could not add kit item");
      return;
    }
    setForm({ ...form, title: "", sharePointUrl: "" });
    router.refresh();
  }

  async function toggle(id: string, isActive: boolean) {
    setRowBusy(id);
    await fetch("/api/admin/resources", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isActive }),
    });
    setRowBusy(null);
    router.refresh();
  }

  async function remove(id: string) {
    if (!window.confirm("Remove this kit item?")) return;
    setRowBusy(id);
    await fetch(`/api/admin/resources?id=${id}`, { method: "DELETE" });
    setRowBusy(null);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <select
          className="lp-field"
          value={form.resourceType}
          onChange={(e) => setForm({ ...form, resourceType: e.target.value })}
        >
          {RESOURCE_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <input
          className="lp-field sm:col-span-1"
          placeholder="Title"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
        />
        <input
          className="lp-field sm:col-span-1"
          placeholder="SharePoint / document URL"
          value={form.sharePointUrl}
          onChange={(e) => setForm({ ...form, sharePointUrl: e.target.value })}
        />
        <BusyButton
          busy={busy}
          idleLabel="Add to kit"
          busyLabel="Adding…"
          disabled={!form.title.trim() || !form.sharePointUrl.trim()}
          onClick={() => void add()}
        />
      </div>
      {error ? (
        <p className="text-sm font-semibold text-[var(--red-flag)]">{error}</p>
      ) : null}

      <ul className="space-y-2">
        {items.length === 0 ? (
          <li className="text-sm text-[#5C5557]">
            No selling-kit items yet — add proposals, pricing and presentations
            sellers can send.
          </li>
        ) : (
          items.map((r) => (
            <li
              key={r.id}
              className={`flex flex-wrap items-center justify-between gap-3 rounded-[3px] border border-[#F0E8EA] px-4 py-2.5 ${
                r.isActive ? "" : "opacity-60"
              }`}
            >
              <div>
                <p className="font-semibold">{r.title}</p>
                <p className="text-xs text-[#7A7275]">
                  {r.resourceType}
                  {r.isActive ? "" : " · disabled"} ·{" "}
                  <a
                    href={r.sharePointUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[var(--blue)]"
                  >
                    Open
                  </a>
                </p>
              </div>
              <div className="flex gap-4">
                <BusyLink
                  busy={rowBusy === r.id}
                  label={r.isActive ? "Disable" : "Enable"}
                  onClick={() => void toggle(r.id, !r.isActive)}
                />
                <BusyLink
                  busy={rowBusy === r.id}
                  label="Remove"
                  busyLabel="Removing…"
                  className="text-sm font-semibold text-[var(--red-flag)]"
                  onClick={() => void remove(r.id)}
                />
              </div>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}

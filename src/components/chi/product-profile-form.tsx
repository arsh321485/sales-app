"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BusyButton } from "@/components/chi/busy-button";

type Props = {
  id: string;
  tagline: string;
  canEditRates: boolean;
  rates: {
    discoveryRateUsd: number;
    demoRateUsd: number;
    signupRateUsd: number;
    adoptionRateUsd: number;
    renewalRateUsd: number;
  };
};

const RATE_FIELDS = [
  ["discoveryRateUsd", "Discovery $"],
  ["demoRateUsd", "Demo $"],
  ["signupRateUsd", "Signup $"],
  ["adoptionRateUsd", "Adoption $"],
  ["renewalRateUsd", "Renewal $"],
] as const;

/** Rates are kept as strings so fields can be cleared and retyped. */
export function ProductProfileForm({ id, tagline, canEditRates, rates }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [text, setText] = useState(tagline);
  const [vals, setVals] = useState<Record<string, string>>(
    Object.fromEntries(RATE_FIELDS.map(([k]) => [k, String(rates[k])])),
  );

  async function save() {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/admin/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id,
        tagline: text,
        ...(canEditRates ? vals : {}),
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setMsg(data.error || "Could not save");
      return;
    }
    setMsg("Saved");
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <input
        className="lp-field w-full"
        placeholder="Tagline shown to sellers"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="grid gap-3 sm:grid-cols-5">
        {RATE_FIELDS.map(([key, label]) => (
          <label key={key} className="text-xs font-semibold text-[#5C5557]">
            {label}
            <input
              className="lp-field mt-1 w-full"
              type="number"
              min={0}
              inputMode="decimal"
              disabled={!canEditRates}
              value={vals[key]}
              onChange={(e) => setVals({ ...vals, [key]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <BusyButton
          busy={busy}
          idleLabel="Save product details"
          busyLabel="Saving…"
          onClick={() => void save()}
        />
        {msg ? <span className="text-sm font-medium text-[var(--blue)]">{msg}</span> : null}
        {!canEditRates ? (
          <span className="text-xs text-[#7A7275]">
            Rates are set by the super admin.
          </span>
        ) : null}
      </div>
    </div>
  );
}

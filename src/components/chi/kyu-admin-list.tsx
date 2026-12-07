"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BusyButton } from "@/components/chi/busy-button";

type Row = {
  id: string;
  name: string;
  email: string;
  kyuStatus: string;
  kyuProvider: string | null;
  kyuExternalId: string | null;
  bankAccountName: string | null;
  bankIban: string | null;
  kyuIdDocUrl: string | null;
  kyuAddressDocUrl: string | null;
  kyuBankLetterUrl: string | null;
};

export function KyuAdminList({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null); // `${userId}:${status}`
  const [error, setError] = useState<string | null>(null);

  async function decide(userId: string, status: string) {
    setBusy(`${userId}:${status}`);
    setError(null);
    try {
      const res = await fetch("/api/chi/kyu", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, status }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Could not update status");
      } else {
        router.refresh();
      }
    } catch {
      setError("Network error — try again");
    }
    setBusy(null);
  }

  return (
    <ul className="space-y-3">
      {error ? (
        <li className="text-sm font-semibold text-[var(--red-flag)]">{error}</li>
      ) : null}
      {rows.map((r) => (
        <li
          key={r.id}
          className="rounded-md border border-[#E7E2E3] bg-white p-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-semibold">
                {r.name}{" "}
                <span className="text-sm font-normal text-[#5C5557]">{r.email}</span>
              </p>
              <p className="mt-1 text-sm text-[#5C5557]">
                Status <strong>{r.kyuStatus}</strong>
                {r.kyuProvider ? ` · ${r.kyuProvider}` : ""}
                {r.kyuExternalId ? ` · ${r.kyuExternalId}` : ""}
              </p>
              <p className="mt-1 text-sm text-[#7A7275]">
                Bank: {r.bankAccountName || "—"} · {r.bankIban || "no IBAN"}
              </p>
              <div className="mt-2 flex flex-wrap gap-3 text-xs">
                {r.kyuIdDocUrl ? (
                  <a className="text-[var(--blue)]" href={r.kyuIdDocUrl} target="_blank" rel="noreferrer">
                    ID doc
                  </a>
                ) : null}
                {r.kyuAddressDocUrl ? (
                  <a
                    className="text-[var(--blue)]"
                    href={r.kyuAddressDocUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Address
                  </a>
                ) : null}
                {r.kyuBankLetterUrl ? (
                  <a
                    className="text-[var(--blue)]"
                    href={r.kyuBankLetterUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Bank letter
                  </a>
                ) : null}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <BusyButton
                busy={busy === `${r.id}:verified`}
                idleLabel="Verify"
                busyLabel="Verifying…"
                disabled={busy !== null || r.kyuStatus === "verified"}
                className="lp-btn lp-btn-amber !min-h-9 !px-3 text-sm"
                onClick={() => void decide(r.id, "verified")}
              />
              <BusyButton
                busy={busy === `${r.id}:action_needed`}
                idleLabel="Action needed"
                busyLabel="Saving…"
                disabled={busy !== null}
                className="lp-btn lp-btn-ghost !min-h-9 !px-3 text-sm"
                onClick={() => void decide(r.id, "action_needed")}
              />
            </div>
          </div>
        </li>
      ))}
      {rows.length === 0 ? (
        <li className="text-sm text-[#5C5557]">No sellers match this filter.</li>
      ) : null}
    </ul>
  );
}

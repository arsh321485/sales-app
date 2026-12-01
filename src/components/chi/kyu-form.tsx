"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const field =
  "lp-field w-full min-h-11 px-3 text-[15px] outline-none focus:border-[var(--blue)]";

export function KyuForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hostedUrl, setHostedUrl] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/chi/kyu", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bankAccountName: fd.get("bankAccountName"),
        bankIban: fd.get("bankIban"),
        kyuIdDocUrl: fd.get("kyuIdDocUrl"),
        kyuAddressDocUrl: fd.get("kyuAddressDocUrl"),
        kyuBankLetterUrl: fd.get("kyuBankLetterUrl"),
        stripeConnectId: fd.get("stripeConnectId") || undefined,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Submit failed");
      return;
    }
    if (data.hostedUrl) setHostedUrl(String(data.hostedUrl));
    setInfo(
      data.provider === "manual"
        ? "Submitted for manual review."
        : `Sent to ${data.provider}. Complete the vendor check if a link appears.`,
    );
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-3">
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">Bank account name</span>
        <input name="bankAccountName" required className={field} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">IBAN / account number</span>
        <input name="bankIban" required className={field} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">ID document URL</span>
        <input name="kyuIdDocUrl" className={field} placeholder="https://…" required />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">Proof of address URL</span>
        <input name="kyuAddressDocUrl" className={field} placeholder="https://…" required />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">Bank letter URL</span>
        <input name="kyuBankLetterUrl" className={field} placeholder="https://…" required />
      </label>
      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">Stripe Connect account (optional)</span>
        <input name="stripeConnectId" className={field} placeholder="acct_…" />
      </label>
      {error ? <p className="text-sm text-[var(--red-flag)]">{error}</p> : null}
      {info ? <p className="text-sm text-emerald-700">{info}</p> : null}
      {hostedUrl ? (
        <a
          href={hostedUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex font-semibold text-[var(--blue)]"
        >
          Continue identity verification →
        </a>
      ) : null}
      <button type="submit" disabled={busy} className="lp-btn lp-btn-amber disabled:opacity-60">
        {busy ? "Submitting…" : "Submit KYU"}
      </button>
    </form>
  );
}

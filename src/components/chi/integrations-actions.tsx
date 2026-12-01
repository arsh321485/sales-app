"use client";

import { useState } from "react";

export function IntegrationsActions() {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function postSlack() {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/integrations/slack/daily", { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    setMsg(
      res.ok
        ? "Slack daily card posted."
        : data.error || "Failed to post Slack card",
    );
  }

  return (
    <div className="rounded-md border border-[#E7E2E3] bg-white p-5">
      <h2 className="text-lg font-bold">Actions</h2>
      <p className="mt-1 text-sm text-[#5C5557]">
        Post today&apos;s Slack update card to the configured channel/webhook.
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={() => void postSlack()}
        className="lp-btn lp-btn-amber mt-4 disabled:opacity-50"
      >
        {busy ? "Posting…" : "Post Slack daily card"}
      </button>
      {msg ? <p className="mt-3 text-sm font-medium text-[var(--blue)]">{msg}</p> : null}
    </div>
  );
}

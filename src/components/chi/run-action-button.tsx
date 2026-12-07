"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BusyButton } from "@/components/chi/busy-button";

function describe(
  kind: "plain" | "reminders" | "buffer",
  fallback: string,
  d: Record<string, unknown>,
) {
  if (kind === "reminders")
    return `Reminded ${d.reminded ?? 0} of ${d.total ?? 0} sellers.`;
  if (kind === "buffer")
    return `Synced ${d.posts ?? d.upserted ?? 0} posts.`;
  return fallback;
}

/** POSTs to an automation endpoint and shows the outcome inline. */
export function RunActionButton({
  endpoint,
  idleLabel,
  busyLabel = "Running…",
  result = "plain",
  successText = "Done.",
  className = "lp-btn lp-btn-amber !min-h-10 !px-4 text-sm",
  disabled,
}: {
  endpoint: string;
  idleLabel: string;
  busyLabel?: string;
  /** How to describe the JSON result (functions cannot cross the server/client boundary). */
  result?: "plain" | "reminders" | "buffer";
  successText?: string;
  className?: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function run() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(endpoint, { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        setMsg({ ok: false, text: String(data.error ?? "Action failed") });
      } else {
        setMsg({ ok: true, text: describe(result, successText, data) });
        router.refresh();
      }
    } catch {
      setMsg({ ok: false, text: "Network error — try again" });
    }
    setBusy(false);
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <BusyButton
        busy={busy}
        idleLabel={idleLabel}
        busyLabel={busyLabel}
        className={className}
        disabled={disabled}
        onClick={() => void run()}
      />
      {msg ? (
        <p
          className={`text-sm font-medium ${
            msg.ok ? "text-emerald-700" : "text-[var(--red-flag)]"
          }`}
        >
          {msg.text}
        </p>
      ) : null}
    </div>
  );
}

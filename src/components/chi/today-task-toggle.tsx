"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function TodayTaskToggle({
  id,
  status,
}: {
  id: string;
  status: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const done = status === "done";

  async function toggle() {
    setBusy(true);
    await fetch("/api/chi/day-tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: done ? "open" : "done" }),
    });
    setBusy(false);
    router.refresh();
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void toggle()}
      className="text-sm font-semibold text-[var(--blue)] disabled:opacity-50"
    >
      {done ? "Reopen" : "Mark done"}
    </button>
  );
}

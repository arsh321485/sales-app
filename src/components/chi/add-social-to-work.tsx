"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function AddSocialToWork({ engagerId }: { engagerId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function add() {
    setBusy(true);
    const res = await fetch("/api/chi/social/add-to-work", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ engagerId }),
    });
    setBusy(false);
    if (res.ok) {
      const data = await res.json();
      router.push(`/work?lead=${data.leadId}`);
      router.refresh();
    }
  }

  return (
    <button type="button" disabled={busy} onClick={() => void add()} className="chi-btn-primary text-xs">
      {busy ? "Adding…" : "Add to Work"}
    </button>
  );
}

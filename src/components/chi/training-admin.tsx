"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BusyButton } from "@/components/chi/busy-button";

export type ModuleRow = {
  id: string;
  order: number;
  slug: string;
  title: string;
  bodyMarkdown: string;
  hasQuiz: boolean;
};

function ModuleEditor({ row }: { row: ModuleRow }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [title, setTitle] = useState(row.title);
  const [body, setBody] = useState(row.bodyMarkdown);

  async function save() {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/admin/chi/training", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: row.id, title, bodyMarkdown: body }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setMsg(data.error || "Could not save module");
      return;
    }
    setMsg("Saved");
    router.refresh();
  }

  return (
    <li className="rounded-[3px] border border-[#E7E2E3]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <span className="font-semibold">
          {row.order}. {row.title}
          {row.hasQuiz ? (
            <span className="ml-2 text-xs font-medium text-[#7A7275]">
              includes quiz
            </span>
          ) : null}
        </span>
        <span className="text-sm text-[var(--blue)]">{open ? "Close" : "Edit"}</span>
      </button>
      {open ? (
        <div className="space-y-3 border-t border-[#F0E8EA] px-4 py-4">
          <input
            className="lp-field w-full"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          {row.hasQuiz && !body ? (
            <p className="text-sm text-[#5C5557]">
              Quiz questions are managed by the platform; you can edit the intro
              text here.
            </p>
          ) : null}
          <textarea
            className="lp-field min-h-[220px] w-full font-mono text-[13px]"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Lesson text (Markdown)"
          />
          <div className="flex items-center gap-3">
            <BusyButton
              busy={busy}
              idleLabel="Save module"
              busyLabel="Saving…"
              onClick={() => void save()}
            />
            {msg ? (
              <span className="text-sm font-medium text-[var(--blue)]">{msg}</span>
            ) : null}
          </div>
        </div>
      ) : null}
    </li>
  );
}

export function TrainingAdmin({
  productId,
  modules,
}: {
  productId: string;
  modules: ModuleRow[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function createDefaults() {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/admin/chi/training", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setMsg(data.error || "Could not create modules");
      return;
    }
    setMsg(
      data.created
        ? `Created ${data.created} module(s).`
        : "All default modules already exist.",
    );
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {modules.length < 6 ? (
        <div className="flex flex-wrap items-center gap-3">
          <BusyButton
            busy={busy}
            idleLabel={
              modules.length === 0
                ? "Create training modules"
                : "Add missing default modules"
            }
            busyLabel="Creating…"
            onClick={() => void createDefaults()}
          />
          {msg ? (
            <span className="text-sm font-medium text-[var(--blue)]">{msg}</span>
          ) : null}
        </div>
      ) : null}
      <ul className="space-y-2">
        {modules.map((m) => (
          <ModuleEditor key={m.id} row={m} />
        ))}
      </ul>
    </div>
  );
}

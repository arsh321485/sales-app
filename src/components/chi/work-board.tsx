"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CYCLE_STEPS, isCorporateEmail } from "@/lib/customerchi";

type LeadRow = {
  id: string;
  leadCode: string;
  company: string;
  productName: string;
  productHideRegulator: boolean;
  cycleStep: string;
  contactName: string | null;
  contactEmail: string | null;
  researchSummary: string | null;
  whyTheyNeedIt: string | null;
  regulatorMandate: string | null;
  complianceReq: string | null;
  clientLifecycle: string | null;
  nextAction: string | null;
};

const field =
  "w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-sm";

export function WorkBoard({
  list,
  leads,
  selectedId,
  activities,
}: {
  list: string;
  leads: LeadRow[];
  selectedId: string | null;
  activities: {
    id: string;
    activityType: string;
    title: string;
    detail: string | null;
    occurredAt: string;
  }[];
}) {
  const router = useRouter();
  const selected = useMemo(
    () => leads.find((l) => l.id === selectedId) ?? null,
    [leads, selectedId],
  );
  const [minimized, setMinimized] = useState(false);
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [callAt, setCallAt] = useState("");
  const [callKind, setCallKind] = useState<"discovery" | "demo">("discovery");
  const [callMins, setCallMins] = useState(30);

  async function addEmail() {
    if (!selected) return;
    setErr(null);
    setMsg(null);
    if (!isCorporateEmail(email)) {
      setErr("Corporate emails only — free-mail domains are rejected.");
      return;
    }
    setBusy(true);
    const res = await fetch(`/api/chi/work/${selected.id}/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setErr(data.error ?? "Failed");
      return;
    }
    setMsg(`Email ${data.status ?? "Queued"} — product pack will send via Sendy.`);
    setEmail("");
    router.refresh();
  }

  async function advance(stepId: string) {
    if (!selected) return;
    setBusy(true);
    setErr(null);
    const res = await fetch(`/api/chi/work/${selected.id}/step`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cycleStep: stepId, note }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setErr(data.error ?? "Failed");
      return;
    }
    setMsg(data.message ?? "Saved");
    setNote("");
    router.refresh();
  }

  async function bookCall() {
    if (!selected || !callAt) {
      setErr("Pick a date and time for the Zoom invite.");
      return;
    }
    setBusy(true);
    setErr(null);
    setMsg(null);
    const res = await fetch(`/api/chi/work/${selected.id}/book-call`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: callKind,
        startAt: new Date(callAt).toISOString(),
        durationMin: callMins,
        withName: selected.contactName,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setErr(data.error ?? "Could not book call");
      return;
    }
    setMsg(
      data.joinUrl
        ? `Booked · ${data.joinUrl}${data.warning ? ` (${data.warning})` : ""}`
        : data.warning || "Booked (no join URL)",
    );
    router.refresh();
  }

  if (leads.length === 0) {
    return (
      <div className="chi-card p-8 text-center text-sm text-[var(--muted)]">
        No {list.toLowerCase()}s yet. Import prospects or wait for campaign assignment.
        <div className="mt-4">
          <Link href="/import" className="chi-btn-primary inline-flex">
            Import from Excel
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[240px_1fr_280px]">
      <aside className="chi-card max-h-[70vh] overflow-y-auto p-2">
        {leads.map((l) => (
          <Link
            key={l.id}
            href={`/work?list=${list === "Client" ? "clients" : "prospects"}&lead=${l.id}`}
            className={`block rounded-xl px-3 py-2.5 text-sm ${
              l.id === selectedId
                ? "bg-[var(--blue)] text-white"
                : "hover:bg-[var(--pink-soft)]"
            }`}
          >
            <span className="font-medium">{l.company}</span>
            <span
              className={`mt-0.5 block text-[11px] ${
                l.id === selectedId ? "text-white/70" : "text-[var(--muted)]"
              }`}
            >
              {l.productName} · {l.leadCode}
            </span>
          </Link>
        ))}
      </aside>

      {selected ? (
        <section className="space-y-4">
          <div className="chi-card sticky top-0 z-10 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-2xl font-bold">{selected.company}</h2>
                <p className="text-sm text-[var(--muted)]">
                  {selected.productName} · {selected.contactName ?? "No contact yet"}
                </p>
              </div>
              <button
                type="button"
                className="text-xs font-semibold text-[var(--blue)]"
                onClick={() => setMinimized((m) => !m)}
              >
                {minimized ? "Show research" : "Minimise research"}
              </button>
            </div>
            {!minimized ? (
              <div className="mt-3 grid gap-2 text-sm md:grid-cols-2">
                <p>
                  <span className="text-[var(--muted)]">Summary · </span>
                  {selected.researchSummary || "Research profile pending."}
                </p>
                <p>
                  <span className="text-[var(--muted)]">Why they may need it · </span>
                  {selected.whyTheyNeedIt || "—"}
                </p>
                {!selected.productHideRegulator ? (
                  <>
                    <p>
                      <span className="text-[var(--muted)]">Regulator mandate · </span>
                      {selected.regulatorMandate || "—"}
                    </p>
                    <p>
                      <span className="text-[var(--muted)]">Compliance · </span>
                      {selected.complianceReq || "—"}
                    </p>
                  </>
                ) : null}
              </div>
            ) : null}
            <div className="mt-4 flex flex-wrap gap-2">
              {CYCLE_STEPS.map((s) => {
                const active = selected.cycleStep === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={busy}
                    onClick={() => void advance(s.id)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                      active
                        ? "bg-[var(--orange)] text-white"
                        : "border border-[var(--border)] bg-white"
                    }`}
                  >
                    {s.n}. {s.label}
                  </button>
                );
              })}
            </div>
          </div>

          {selected.clientLifecycle ? (
            <div className="chi-card p-4 text-sm">
              Client lifecycle:{" "}
              <strong>{selected.clientLifecycle}</strong>
            </div>
          ) : null}

          {err ? <p className="text-sm text-[var(--red-flag)]">{err}</p> : null}
          {msg ? <p className="text-sm text-emerald-700">{msg}</p> : null}
        </section>
      ) : null}

      <aside className="chi-card space-y-4 p-4">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-[var(--muted)]">
          Right panel
        </h3>
        <div>
          <p className="mb-1 text-xs font-medium text-[var(--muted)]">Add corporate email</p>
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
            className={field}
          />
          <button
            type="button"
            disabled={busy || !selected}
            onClick={() => void addEmail()}
            className="chi-btn-primary mt-2 w-full text-xs"
          >
            Add email → Sendy queue
          </button>
        </div>
        <div>
          <p className="mb-1 text-xs font-medium text-[var(--muted)]">Book Zoom call</p>
          <select
            className={`${field} mb-2`}
            value={callKind}
            onChange={(e) => {
              const k = e.target.value as "discovery" | "demo";
              setCallKind(k);
              setCallMins(k === "demo" ? 45 : 30);
            }}
          >
            <option value="discovery">Discovery</option>
            <option value="demo">Demo</option>
          </select>
          <input
            type="datetime-local"
            value={callAt}
            onChange={(e) => setCallAt(e.target.value)}
            className={`${field} mb-2`}
          />
          <select
            className={`${field} mb-2`}
            value={callMins}
            onChange={(e) => setCallMins(Number(e.target.value))}
          >
            <option value={30}>30 minutes</option>
            <option value={45}>45 minutes</option>
            <option value={60}>60 minutes</option>
          </select>
          <button
            type="button"
            disabled={busy || !selected}
            onClick={() => void bookCall()}
            className="chi-btn-accent w-full text-xs"
          >
            Send Zoom invite
          </button>
        </div>
        <div>
          <p className="mb-1 text-xs font-medium text-[var(--muted)]">Notes</p>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            className={field}
            placeholder="Call notes (due within 1 hour after Zoom ends)"
          />
        </div>
        <div>
          <p className="mb-2 text-xs font-medium text-[var(--muted)]">Activity</p>
          <ul className="max-h-48 space-y-2 overflow-y-auto text-xs">
            {activities.map((a) => (
              <li key={a.id} className="border-b border-[var(--border)] pb-2">
                <p className="font-medium">{a.title}</p>
                <p className="text-[var(--muted)]">
                  {a.activityType} · {new Date(a.occurredAt).toLocaleString()}
                </p>
              </li>
            ))}
            {activities.length === 0 ? (
              <li className="text-[var(--muted)]">No activity yet</li>
            ) : null}
          </ul>
        </div>
      </aside>
    </div>
  );
}

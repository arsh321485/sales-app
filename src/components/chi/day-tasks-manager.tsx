"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { GOAL_METRICS, metricLabel, stepLabel } from "@/lib/seller-progress";
import { BusyButton, BusyLink } from "@/components/chi/busy-button";

type Seller = { id: string; name: string; email: string };
type Product = { id: string; name: string };
type LeadOpt = {
  id: string;
  leadCode: string;
  orgName: string;
  ownerId: string | null;
  cycleStep: string;
};
type Task = {
  id: string;
  title: string;
  step: string | null;
  metric: string | null;
  target: number;
  leadId: string | null;
  productId: string | null;
  status: string;
  notes: string | null;
  day: string;
};

const STEPS = [
  "1_prospecting",
  "2_discovery",
  "3_demo",
  "4_proposal",
] as const;

export function DayTasksManager({
  sellers,
  products,
  leads,
  initialSellerId,
  initialDay,
  initialTasks,
}: {
  sellers: Seller[];
  products: Product[];
  leads: LeadOpt[];
  initialSellerId: string;
  initialDay: string;
  initialTasks: Task[];
}) {
  const router = useRouter();
  const [sellerId, setSellerId] = useState(initialSellerId);
  const [day, setDay] = useState(initialDay);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fillBusy, setFillBusy] = useState(false);
  const [fillMsg, setFillMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [rowBusy, setRowBusy] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: "",
    step: "1_prospecting",
    metric: "",
    target: "1",
    leadId: "",
    productId: "",
    notes: "",
  });

  const sellerLeads = useMemo(
    () =>
      leads.filter(
        (l) => !l.ownerId || l.ownerId === sellerId || form.leadId === l.id,
      ),
    [leads, sellerId, form.leadId],
  );

  useEffect(() => {
    if (sellerId === initialSellerId && day === initialDay) return;
    const q = new URLSearchParams({ sellerId, day });
    router.push(`/admin/tasks?${q.toString()}`);
  }, [sellerId, day, initialSellerId, initialDay, router]);

  async function create() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/admin/chi/day-tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sellerId,
        day,
        title: form.title,
        step: form.step || null,
        metric: form.metric || null,
        target: Math.max(1, Number(form.target) || 1),
        leadId: form.leadId || null,
        productId: form.productId || null,
        notes: form.notes || null,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error || "Could not save task");
      return;
    }
    setForm({ ...form, title: "", leadId: "", notes: "" });
    router.refresh();
  }

  async function setStatus(id: string, status: string) {
    setRowBusy(`s-${id}`);
    await fetch("/api/admin/chi/day-tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    router.refresh();
    setRowBusy(null);
  }

  async function remove(id: string) {
    setRowBusy(`r-${id}`);
    await fetch(`/api/admin/chi/day-tasks?id=${id}`, { method: "DELETE" });
    router.refresh();
    setRowBusy(null);
  }

  async function pushFromDayGoals() {
    setFillBusy(true);
    setFillMsg(null);
    try {
      const res = await fetch("/api/admin/chi/day-tasks/from-goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sellerId, day }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFillMsg({ ok: false, text: data.error || "Could not create from goals" });
      } else if (data.created > 0) {
        setFillMsg({
          ok: true,
          text: `Added ${data.created} task${data.created === 1 ? "" : "s"} from day goals${
            data.skipped ? ` (${data.skipped} already on this plan)` : ""
          }.`,
        });
        router.refresh();
      } else {
        setFillMsg({
          ok: true,
          text: "All day goals are already on this plan — nothing new to add.",
        });
      }
    } catch {
      setFillMsg({ ok: false, text: "Network error — try again" });
    }
    setFillBusy(false);
  }

  if (!sellers.length) {
    return (
      <p className="text-sm text-[#5C5557]">
        No sellers available. Create a seller under Users and certify them on a
        product first.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3 rounded-md border border-[#E7E2E3] bg-white p-4">
        <label className="text-sm">
          <span className="mb-1 block font-semibold text-[#5C5557]">Seller</span>
          <select
            className="lp-field min-w-[220px]"
            value={sellerId}
            onChange={(e) => setSellerId(e.target.value)}
          >
            {sellers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · {s.email}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-semibold text-[#5C5557]">Day</span>
          <input
            type="date"
            className="lp-field"
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
        </label>
        <div className="flex flex-col justify-end gap-1">
          <BusyButton
            busy={fillBusy}
            idleLabel="Fill from day goals"
            busyLabel="Filling…"
            disabled={busy}
            className="lp-btn lp-btn-ghost"
            onClick={() => void pushFromDayGoals()}
          />
        </div>
        {fillMsg ? (
          <p
            role="status"
            className={`basis-full text-sm font-semibold ${
              fillMsg.ok ? "text-emerald-700" : "text-[var(--red-flag)]"
            }`}
          >
            {fillMsg.text}
          </p>
        ) : null}
      </div>

      <div className="rounded-md border border-[#E7E2E3] bg-white p-5">
        <h2 className="font-bold">Assign task</h2>
        <p className="mt-1 text-sm text-[#5C5557]">
          Shows on the seller&apos;s Today plan. Optional lead is assigned to
          them if needed.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <input
            className="lp-field sm:col-span-2"
            placeholder="Task title (e.g. Book discovery with Halden Freight)"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <select
            className="lp-field"
            value={form.step}
            onChange={(e) => setForm({ ...form, step: e.target.value })}
          >
            {STEPS.map((s) => (
              <option key={s} value={s}>
                {stepLabel(s)}
              </option>
            ))}
          </select>
          <select
            className="lp-field"
            value={form.metric}
            onChange={(e) => setForm({ ...form, metric: e.target.value })}
          >
            <option value="">No auto metric</option>
            {GOAL_METRICS.map((m) => (
              <option key={m} value={m}>
                {metricLabel(m)}
              </option>
            ))}
          </select>
          <input
            className="lp-field"
            type="number"
            inputMode="numeric"
            min={1}
            placeholder="Target"
            value={form.target}
            onChange={(e) => setForm({ ...form, target: e.target.value })}
          />
          <select
            className="lp-field"
            value={form.productId}
            onChange={(e) => setForm({ ...form, productId: e.target.value })}
          >
            <option value="">Any product</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            className="lp-field sm:col-span-2"
            value={form.leadId}
            onChange={(e) => setForm({ ...form, leadId: e.target.value })}
          >
            <option value="">No specific prospect</option>
            {sellerLeads.map((l) => (
              <option key={l.id} value={l.id}>
                {l.orgName} ({l.leadCode})
                {l.ownerId && l.ownerId !== sellerId ? " · reassign" : ""}
              </option>
            ))}
          </select>
          <input
            className="lp-field sm:col-span-2 lg:col-span-3"
            placeholder="Notes for seller (optional)"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </div>
        {error ? (
          <p className="mt-3 text-sm font-semibold text-[var(--red-flag)]">{error}</p>
        ) : null}
        <BusyButton
          busy={busy}
          idleLabel="Assign to seller"
          busyLabel="Assigning…"
          disabled={!form.title.trim()}
          className="lp-btn lp-btn-amber mt-4"
          onClick={() => void create()}
        />
      </div>

      <section className="rounded-md border border-[#E7E2E3] bg-white p-5">
        <h2 className="font-bold">
          Plan for {day}
          <span className="ml-2 text-sm font-medium text-[#5C5557]">
            {initialTasks.length} task{initialTasks.length === 1 ? "" : "s"}
          </span>
        </h2>
        <ul className="mt-4 space-y-2">
          {initialTasks.length === 0 ? (
            <li className="text-sm text-[#5C5557]">
              Nothing assigned yet for this seller and day.
            </li>
          ) : (
            initialTasks.map((t) => {
              const lead = leads.find((l) => l.id === t.leadId);
              return (
                <li
                  key={t.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-[3px] border border-[#F0E8EA] px-4 py-3"
                >
                  <div>
                    <p className="font-semibold">{t.title}</p>
                    <p className="mt-1 text-sm text-[#5C5557]">
                      {stepLabel(t.step)}
                      {t.metric
                        ? ` · ${metricLabel(t.metric)} target ${t.target}`
                        : t.target > 1
                          ? ` · target ${t.target}`
                          : ""}
                      {lead ? ` · ${lead.orgName}` : ""}
                      {` · ${t.status}`}
                    </p>
                    {t.notes ? (
                      <p className="mt-1 text-sm text-[#5C5557]">{t.notes}</p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-3 text-sm font-semibold">
                    {t.status !== "done" ? (
                      <BusyLink
                        busy={rowBusy === `s-${t.id}`}
                        label="Mark done"
                        busyLabel="Saving…"
                        onClick={() => void setStatus(t.id, "done")}
                      />
                    ) : (
                      <BusyLink
                        busy={rowBusy === `s-${t.id}`}
                        label="Reopen"
                        busyLabel="Saving…"
                        onClick={() => void setStatus(t.id, "open")}
                      />
                    )}
                    <BusyLink
                      busy={rowBusy === `r-${t.id}`}
                      label="Remove"
                      busyLabel="Removing…"
                      className="text-sm font-semibold text-[var(--red-flag)]"
                      onClick={() => void remove(t.id)}
                    />
                  </div>
                </li>
              );
            })
          )}
        </ul>
      </section>
    </div>
  );
}

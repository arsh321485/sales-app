"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BusyButton, BusyLink } from "@/components/chi/busy-button";
import { LinkedInStatusPill } from "@/components/chi/linkedin-status";
import { LINKEDIN_STATUSES, statusLabel } from "@/lib/linkedin";

type HistoryRow = {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  note: string | null;
  createdAt: string;
  changedByName: string | null;
};

type Lead = {
  id: string;
  name: string;
  designation: string | null;
  normalizedTitle: string | null;
  company: string | null;
  industry: string | null;
  country: string | null;
  city: string | null;
  linkedinUrl: string;
  email: string | null;
  phone: string | null;
  notes: string | null;
  connectionStatus: string;
  relevanceScore: number | null;
  relevanceReason: string | null;
  productCode: string;
  productName: string;
  assignedToId: string | null;
  assignedToName: string | null;
  researchedByName: string | null;
  requestSentAt: string | null;
  approvedAt: string | null;
  history: HistoryRow[];
};

export function LinkedInLeadDetail({
  lead,
  assignees,
}: {
  lead: Lead;
  assignees: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState(lead.notes ?? "");
  const [assignedToId, setAssignedToId] = useState(lead.assignedToId ?? "");

  async function patch(body: Record<string, unknown>, key: string) {
    setBusy(key);
    setError(null);
    try {
      const res = await fetch("/api/admin/linkedin/leads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: lead.id, ...body }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error || "Update failed");
      else router.refresh();
    } catch {
      setError("Network error");
    }
    setBusy(null);
  }

  return (
    <div className="space-y-6">
      <div className="rounded-md border border-[#E7E2E3] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold">{lead.name}</h2>
            <p className="mt-1 text-[#5C5557]">
              {lead.normalizedTitle || lead.designation || "—"}
              {lead.company ? ` · ${lead.company}` : ""}
            </p>
            <p className="mt-2">
              <LinkedInStatusPill status={lead.connectionStatus} />{" "}
              <span className="text-sm text-[#7A7275]">
                {lead.productCode} · {lead.productName}
              </span>
            </p>
          </div>
          <a
            href={lead.linkedinUrl}
            target="_blank"
            rel="noreferrer"
            className="lp-btn lp-btn-amber !min-h-10 !px-4 text-sm"
          >
            Open on LinkedIn
          </a>
        </div>

        <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold uppercase text-[#7A7275]">Email</dt>
            <dd>{lead.email || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase text-[#7A7275]">Phone</dt>
            <dd>{lead.phone || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase text-[#7A7275]">Location</dt>
            <dd>
              {[lead.city, lead.country].filter(Boolean).join(", ") || "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase text-[#7A7275]">Industry</dt>
            <dd>{lead.industry || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase text-[#7A7275]">Score</dt>
            <dd>
              {lead.relevanceScore != null ? lead.relevanceScore : "—"}
              {lead.relevanceReason ? ` — ${lead.relevanceReason}` : ""}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase text-[#7A7275]">Researched by</dt>
            <dd>{lead.researchedByName || "—"}</dd>
          </div>
        </dl>

        {error ? (
          <p className="mt-3 text-sm font-semibold text-[var(--red-flag)]">{error}</p>
        ) : null}

        <div className="mt-5">
          <p className="text-sm font-semibold">Update connection status</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {LINKEDIN_STATUSES.filter((s) => s !== lead.connectionStatus).map(
              (s) => (
                <BusyButton
                  key={s}
                  busy={busy === `status:${s}`}
                  idleLabel={statusLabel(s)}
                  busyLabel="Saving…"
                  className="lp-btn lp-btn-ghost !min-h-9 !px-3 text-sm"
                  onClick={() => void patch({ connectionStatus: s }, `status:${s}`)}
                />
              ),
            )}
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            <span className="mb-1 block font-semibold text-[#5C5557]">Assign to</span>
            <select
              className="lp-field w-full"
              value={assignedToId}
              onChange={(e) => setAssignedToId(e.target.value)}
            >
              <option value="">Unassigned</option>
              {assignees.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end">
            <BusyButton
              busy={busy === "assign"}
              idleLabel="Save assignee"
              busyLabel="Saving…"
              className="lp-btn lp-btn-ghost"
              onClick={() =>
                void patch(
                  { assignedToId: assignedToId || null },
                  "assign",
                )
              }
            />
          </div>
        </div>

        <label className="mt-4 block text-sm">
          <span className="mb-1 block font-semibold text-[#5C5557]">Notes</span>
          <textarea
            className="lp-field min-h-24 w-full"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
        <BusyButton
          busy={busy === "notes"}
          idleLabel="Save notes"
          busyLabel="Saving…"
          className="lp-btn lp-btn-ghost mt-2"
          onClick={() => void patch({ notes }, "notes")}
        />

        <div className="mt-6 border-t border-[#F0E8EA] pt-4">
          <BusyLink
            busy={busy === "delete"}
            label="Soft-delete this lead"
            busyLabel="Deleting…"
            className="text-sm font-semibold text-[var(--red-flag)]"
            onClick={() => {
              if (window.confirm("Soft-delete this LinkedIn lead?")) {
                void patch({ isDeleted: true }, "delete").then(() => {
                  router.push("/admin/linkedin/leads");
                });
              }
            }}
          />
        </div>
      </div>

      <section className="rounded-md border border-[#E7E2E3] bg-white p-5">
        <h3 className="font-bold">Status history</h3>
        <ul className="mt-3 space-y-2 text-sm">
          {lead.history.map((h) => (
            <li
              key={h.id}
              className="flex flex-wrap justify-between gap-2 border-b border-[#F0E8EA] py-2"
            >
              <span>
                {h.fromStatus ? (
                  <>
                    {statusLabel(h.fromStatus)} → {statusLabel(h.toStatus)}
                  </>
                ) : (
                  statusLabel(h.toStatus)
                )}
                {h.note ? ` · ${h.note}` : ""}
                {h.changedByName ? ` · ${h.changedByName}` : ""}
              </span>
              <span className="text-xs text-[#7A7275]">
                {new Date(h.createdAt).toLocaleString()}
              </span>
            </li>
          ))}
          {lead.history.length === 0 ? (
            <li className="text-[#5C5557]">No history yet.</li>
          ) : null}
        </ul>
      </section>
    </div>
  );
}

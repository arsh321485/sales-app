"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BusyButton, BusyLink } from "@/components/chi/busy-button";
import { LinkedInStatusPill } from "@/components/chi/linkedin-status";
import { canTransition, LINKEDIN_STATUSES } from "@/lib/linkedin";

export type LinkedInLeadRow = {
  id: string;
  name: string;
  designation: string | null;
  company: string | null;
  linkedinUrl: string;
  connectionStatus: string;
  relevanceScore: number | null;
  productCode: string;
  productId: string;
  assignedToName: string | null;
  requestSentAt: string | null;
};

const NEXT: Record<string, string[]> = {
  not_contacted: ["request_sent"],
  request_sent: ["pending", "withdrawn"],
  pending: ["approved", "withdrawn", "rejected"],
  approved: [],
  withdrawn: ["request_sent"],
  rejected: ["not_contacted"],
};

export function LinkedInLeadsManager({
  rows,
  products,
}: {
  rows: LinkedInLeadRow[];
  products: { id: string; code: string; name: string }[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    name: "",
    linkedinUrl: "",
    designation: "",
    company: "",
    productId: products[0]?.id ?? "",
  });

  async function setStatus(id: string, connectionStatus: string) {
    setBusyId(`${id}:${connectionStatus}`);
    setError(null);
    try {
      const res = await fetch("/api/admin/linkedin/leads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, connectionStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error || "Could not update status");
      else router.refresh();
    } catch {
      setError("Network error");
    }
    setBusyId(null);
  }

  async function create() {
    setBusyId("create");
    setError(null);
    try {
      const res = await fetch("/api/admin/linkedin/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not create lead");
      } else {
        setForm({ ...form, name: "", linkedinUrl: "", designation: "", company: "" });
        setShowAdd(false);
        router.refresh();
      }
    } catch {
      setError("Network error");
    }
    setBusyId(null);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <BusyButton
          busy={false}
          idleLabel={showAdd ? "Cancel" : "Add lead"}
          className="lp-btn lp-btn-ghost !min-h-9 !px-3 text-sm"
          onClick={() => setShowAdd((v) => !v)}
        />
      </div>

      {showAdd ? (
        <div className="rounded-md border border-[#E7E2E3] bg-white p-4">
          <h3 className="font-bold">Manual lead</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <input
              className="lp-field"
              placeholder="Full name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <input
              className="lp-field"
              placeholder="LinkedIn URL (linkedin.com/in/...)"
              value={form.linkedinUrl}
              onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })}
            />
            <input
              className="lp-field"
              placeholder="Title"
              value={form.designation}
              onChange={(e) => setForm({ ...form, designation: e.target.value })}
            />
            <input
              className="lp-field"
              placeholder="Company"
              value={form.company}
              onChange={(e) => setForm({ ...form, company: e.target.value })}
            />
            <select
              className="lp-field"
              value={form.productId}
              onChange={(e) => setForm({ ...form, productId: e.target.value })}
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} · {p.name}
                </option>
              ))}
            </select>
          </div>
          <BusyButton
            busy={busyId === "create"}
            idleLabel="Save lead"
            busyLabel="Saving…"
            disabled={!form.name.trim() || !form.linkedinUrl.trim()}
            className="lp-btn lp-btn-amber mt-3"
            onClick={() => void create()}
          />
        </div>
      ) : null}

      {error ? (
        <p className="text-sm font-semibold text-[var(--red-flag)]">{error}</p>
      ) : null}

      <ul className="space-y-2">
        {rows.map((r) => {
          const next = NEXT[r.connectionStatus] ?? [];
          return (
            <li
              key={r.id}
              className="rounded-md border border-[#E7E2E3] bg-white px-4 py-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    <Link
                      href={`/admin/linkedin/leads/${r.id}`}
                      className="text-[var(--ink)] hover:text-[var(--blue)]"
                    >
                      {r.name}
                    </Link>{" "}
                    <LinkedInStatusPill status={r.connectionStatus} />
                  </p>
                  <p className="mt-1 text-sm text-[#5C5557]">
                    {r.designation || "—"}
                    {r.company ? ` · ${r.company}` : ""} · {r.productCode}
                    {r.assignedToName ? ` · ${r.assignedToName}` : ""}
                    {r.relevanceScore != null ? ` · score ${r.relevanceScore}` : ""}
                  </p>
                  <a
                    href={r.linkedinUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-block text-xs font-semibold text-[var(--blue)]"
                  >
                    Open LinkedIn →
                  </a>
                </div>
                <div className="flex flex-wrap gap-3">
                  {next.map((s) => (
                    <BusyLink
                      key={s}
                      busy={busyId === `${r.id}:${s}`}
                      label={
                        s === "request_sent"
                          ? "Mark request sent"
                          : s === "pending"
                            ? "Mark pending"
                            : s === "approved"
                              ? "Mark approved"
                              : s === "withdrawn"
                                ? "Withdraw"
                                : s === "rejected"
                                  ? "Rejected"
                                  : s
                      }
                      busyLabel="Saving…"
                      onClick={() => void setStatus(r.id, s)}
                    />
                  ))}
                  {/* Super correction: jump to any other status */}
                  {LINKEDIN_STATUSES.filter(
                    (s) =>
                      s !== r.connectionStatus &&
                      !next.includes(s) &&
                      canTransition(r.connectionStatus, s, true),
                  )
                    .slice(0, 0) /* hide bulk corrections in list — use detail */
                    .map((s) => (
                      <span key={s} />
                    ))}
                </div>
              </div>
            </li>
          );
        })}
        {rows.length === 0 ? (
          <li className="text-sm text-[#5C5557]">No leads match this filter.</li>
        ) : null}
      </ul>
    </div>
  );
}

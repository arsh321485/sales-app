"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge, Panel } from "@/components/ui";

const field =
  "w-full rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm";
const btn =
  "rounded-md bg-[var(--accent)] px-3 py-2 text-sm font-medium text-white disabled:opacity-60";
const btnGhost =
  "rounded-md border border-[var(--border)] bg-white px-2 py-1 text-xs disabled:opacity-60";

export type CertRow = {
  id: string;
  name: string;
  standard: string | null;
  certificationBody: string | null;
  accreditationBody: string | null;
  issueDate: string | null;
  expiryDate: string | null;
  status: string;
  scope: string | null;
  certificateNumber: string | null;
  sourceUrl: string | null;
  verificationStatus: string;
  notes: string | null;
};

export function CertificationsPanel({
  organizationId,
  certifications,
}: {
  organizationId: string;
  certifications: CertRow[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/certifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        organizationId,
        name: String(fd.get("name") || ""),
        standard: String(fd.get("standard") || "") || null,
        certificationBody: String(fd.get("certificationBody") || "") || null,
        accreditationBody: String(fd.get("accreditationBody") || "") || null,
        issueDate: String(fd.get("issueDate") || "") || null,
        expiryDate: String(fd.get("expiryDate") || "") || null,
        status: String(fd.get("status") || "Unknown"),
        scope: String(fd.get("scope") || "") || null,
        certificateNumber: String(fd.get("certificateNumber") || "") || null,
        sourceUrl: String(fd.get("sourceUrl") || "") || null,
        notes: String(fd.get("notes") || "") || null,
        verificationStatus: "Human",
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Could not add certification");
      return;
    }
    e.currentTarget.reset();
    router.refresh();
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this certification?")) return;
    setBusy(true);
    await fetch(`/api/certifications?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    setBusy(false);
    router.refresh();
  }

  return (
    <Panel title="Certifications">
      <p className="mb-3 text-sm text-[var(--muted)]">
        ISO / management-system certifications, issuing body, accreditation (IAF, UAF,
        IAS…), validity and scope.
      </p>

      {certifications.length === 0 ? (
        <p className="mb-4 text-sm text-[var(--muted)]">No certifications recorded yet.</p>
      ) : (
        <ul className="mb-4 space-y-3">
          {certifications.map((c) => (
            <li
              key={c.id}
              className="rounded-lg border border-[var(--border)] bg-white/60 px-3 py-2 text-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-[var(--ink)]">
                    {c.name}
                    {c.standard ? (
                      <span className="font-normal text-[var(--muted)]"> · {c.standard}</span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--muted)]">
                    {[
                      c.certificationBody ? `CB: ${c.certificationBody}` : null,
                      c.accreditationBody ? `AB: ${c.accreditationBody}` : null,
                      c.certificateNumber ? `#${c.certificateNumber}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--muted)]">
                    Issued{" "}
                    {c.issueDate
                      ? new Date(c.issueDate).toLocaleDateString("en-GB")
                      : "—"}{" "}
                    · Expires{" "}
                    {c.expiryDate
                      ? new Date(c.expiryDate).toLocaleDateString("en-GB")
                      : "—"}
                  </p>
                  {c.scope ? (
                    <p className="mt-1 text-xs">Scope: {c.scope}</p>
                  ) : null}
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Badge
                    tone={
                      c.status === "Active"
                        ? "ok"
                        : c.status === "Expired"
                          ? "danger"
                          : "neutral"
                    }
                  >
                    {c.status}
                  </Badge>
                  <Badge tone="info">{c.verificationStatus}</Badge>
                  <button
                    type="button"
                    className={btnGhost}
                    disabled={busy}
                    onClick={() => void remove(c.id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={add} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-sm">
          <span className="mb-1 block text-[var(--muted)]">Name *</span>
          <input name="name" className={field} placeholder="ISO 27001" required />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-[var(--muted)]">Standard</span>
          <input name="standard" className={field} placeholder="ISO 27001:2022" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-[var(--muted)]">Status</span>
          <select name="status" className={field} defaultValue="Active">
            <option>Active</option>
            <option>Expired</option>
            <option>Suspended</option>
            <option>Pending</option>
            <option>Unknown</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-[var(--muted)]">Certification body</span>
          <input name="certificationBody" className={field} />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-[var(--muted)]">Accreditation body</span>
          <input name="accreditationBody" className={field} placeholder="IAF / UAF / IAS" />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-[var(--muted)]">Certificate #</span>
          <input name="certificateNumber" className={field} />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-[var(--muted)]">Issue date</span>
          <input name="issueDate" type="date" className={field} />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-[var(--muted)]">Expiry date</span>
          <input name="expiryDate" type="date" className={field} />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-[var(--muted)]">Source URL</span>
          <input name="sourceUrl" className={field} />
        </label>
        <label className="text-sm sm:col-span-2 lg:col-span-3">
          <span className="mb-1 block text-[var(--muted)]">Scope</span>
          <input name="scope" className={field} />
        </label>
        <label className="text-sm sm:col-span-2 lg:col-span-3">
          <span className="mb-1 block text-[var(--muted)]">Notes</span>
          <textarea name="notes" rows={2} className={field} />
        </label>
        <div>
          <button type="submit" disabled={busy} className={btn}>
            {busy ? "Saving…" : "Add certification"}
          </button>
        </div>
        {error ? (
          <p className="sm:col-span-2 text-sm text-rose-700">{error}</p>
        ) : null}
      </form>
    </Panel>
  );
}

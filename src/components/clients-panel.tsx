"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui";

const field =
  "w-full rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm";
const btn =
  "rounded-md bg-[var(--accent)] px-3 py-2 text-sm font-medium text-white disabled:opacity-60";

export type ClientListItem = {
  id: string;
  status: string;
  engagementStage: string | null;
  contacted: boolean;
  lastContactedAt: string | null;
  nextFollowUpAt: string | null;
  contractValue: number | null;
  currency: string;
  orgName: string;
  organizationId: string;
  productName: string | null;
  productId: string | null;
  ownerName: string | null;
};

export function NewClientForm({
  products,
  organizations,
  defaultProductId,
}: {
  products: { id: string; name: string }[];
  organizations: { id: string; orgName: string }[];
  defaultProductId?: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [orgName, setOrgName] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    const fd = new FormData(e.currentTarget);
    const typed = String(fd.get("orgName") || "").trim();
    const pickedId = String(fd.get("organizationId") || "");
    const res = await fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orgName: typed || undefined,
        organizationId: pickedId || undefined,
        productId: String(fd.get("productId") || "") || null,
        status: String(fd.get("status") || "Active"),
        engagementStage: String(fd.get("engagementStage") || "Engaged"),
        contractValue: fd.get("contractValue") || null,
        notes: String(fd.get("notes") || "") || null,
        contacted: fd.get("contacted") === "on",
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Could not create client");
      return;
    }
    router.push(`/clients/${data.id}`);
    router.refresh();
  }

  async function importFromWon() {
    setBusy(true);
    setError(null);
    setNotice(null);
    const res = await fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        importFromWon: true,
        productId: defaultProductId || null,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Import failed");
      return;
    }
    setNotice(
      `Imported ${data.created ?? 0} from Won leads` +
        (data.skipped ? ` (${data.skipped} already clients)` : ""),
    );
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <label className="text-sm sm:col-span-2 lg:col-span-3">
        <span className="mb-1 block text-[var(--muted)]">
          Organization name (type freely — no need to pick from a list)
        </span>
        <input
          name="orgName"
          list="client-org-suggestions"
          className={field}
          placeholder="e.g. Acme Corp or J.C. Bose University"
          value={orgName}
          onChange={(e) => setOrgName(e.target.value)}
          required
        />
        <datalist id="client-org-suggestions">
          {organizations.map((o) => (
            <option key={o.id} value={o.orgName} />
          ))}
        </datalist>
      </label>
      <div className="sm:col-span-2 lg:col-span-3 space-y-2">
        <div className="flex flex-wrap gap-2">
          <Link
            href="/import"
            className="rounded-md bg-[var(--accent)] px-3 py-2 text-sm font-medium text-white"
          >
            Import universities / contacts from Excel
          </Link>
          <button
            type="button"
            disabled={busy}
            onClick={() => void importFromWon()}
            className="rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm disabled:opacity-60"
          >
            Import already available Won deals as clients
          </button>
        </div>
        <p className="text-xs text-[var(--muted)]">
          Excel import creates Organizations + Leads (university sheets → GRCMentor).
          Won-deals import only fills this Existing Clients list.
        </p>
      </div>
      <label className="text-sm">
        <span className="mb-1 block text-[var(--muted)]">Product</span>
        <select
          name="productId"
          className={field}
          defaultValue={defaultProductId ?? ""}
        >
          <option value="">Any / none</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-[var(--muted)]">Status</span>
        <select name="status" className={field} defaultValue="Active">
          <option>Active</option>
          <option>Onboarding</option>
          <option>AtRisk</option>
          <option>Paused</option>
          <option>Churned</option>
        </select>
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-[var(--muted)]">Engagement stage</span>
        <select name="engagementStage" className={field} defaultValue="Engaged">
          <option>Onboarding</option>
          <option>Engaged</option>
          <option>Renewal</option>
          <option>Expansion</option>
          <option>Support</option>
        </select>
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-[var(--muted)]">Contract value</span>
        <input name="contractValue" type="number" step="0.01" className={field} />
      </label>
      <label className="flex items-end gap-2 text-sm pb-2">
        <input name="contacted" type="checkbox" />
        Already contacted
      </label>
      <label className="text-sm sm:col-span-2 lg:col-span-3">
        <span className="mb-1 block text-[var(--muted)]">Notes</span>
        <textarea name="notes" rows={2} className={field} />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy} className={btn}>
          {busy ? "Saving…" : "Add client"}
        </button>
        {notice ? <span className="text-sm text-emerald-800">{notice}</span> : null}
      </div>
      {error ? (
        <p className="sm:col-span-2 lg:col-span-3 text-sm text-rose-700">{error}</p>
      ) : null}
    </form>
  );
}

export function ClientDetailForm({
  client,
  products,
}: {
  client: {
    id: string;
    status: string;
    engagementStage: string | null;
    contacted: boolean;
    lastContactedAt: string | null;
    nextFollowUpAt: string | null;
    contractValue: number | null;
    currency: string;
    notes: string | null;
    productId: string | null;
  };
  products: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/clients", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: client.id,
        status: String(fd.get("status")),
        engagementStage: String(fd.get("engagementStage") || "") || null,
        contacted: fd.get("contacted") === "on",
        lastContactedAt: String(fd.get("lastContactedAt") || "") || null,
        nextFollowUpAt: String(fd.get("nextFollowUpAt") || "") || null,
        contractValue: fd.get("contractValue") || null,
        currency: String(fd.get("currency") || "INR"),
        productId: String(fd.get("productId") || "") || null,
        notes: String(fd.get("notes") || "") || null,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Could not save");
      return;
    }
    setNotice("Client updated.");
    router.refresh();
  }

  function toInputDate(iso: string | null) {
    if (!iso) return "";
    return iso.slice(0, 10);
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <label className="text-sm">
        <span className="mb-1 block text-[var(--muted)]">Status</span>
        <select name="status" className={field} defaultValue={client.status}>
          <option>Active</option>
          <option>Onboarding</option>
          <option>AtRisk</option>
          <option>Paused</option>
          <option>Churned</option>
        </select>
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-[var(--muted)]">Engagement stage</span>
        <select
          name="engagementStage"
          className={field}
          defaultValue={client.engagementStage ?? "Engaged"}
        >
          <option>Onboarding</option>
          <option>Engaged</option>
          <option>Renewal</option>
          <option>Expansion</option>
          <option>Support</option>
        </select>
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-[var(--muted)]">Product</span>
        <select name="productId" className={field} defaultValue={client.productId ?? ""}>
          <option value="">Any / none</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-[var(--muted)]">Last contacted</span>
        <input
          name="lastContactedAt"
          type="date"
          className={field}
          defaultValue={toInputDate(client.lastContactedAt)}
        />
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-[var(--muted)]">Next follow-up</span>
        <input
          name="nextFollowUpAt"
          type="date"
          className={field}
          defaultValue={toInputDate(client.nextFollowUpAt)}
        />
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-[var(--muted)]">Contract value</span>
        <input
          name="contractValue"
          type="number"
          step="0.01"
          className={field}
          defaultValue={client.contractValue ?? ""}
        />
      </label>
      <label className="text-sm">
        <span className="mb-1 block text-[var(--muted)]">Currency</span>
        <input name="currency" className={field} defaultValue={client.currency} />
      </label>
      <label className="flex items-end gap-2 text-sm pb-2">
        <input name="contacted" type="checkbox" defaultChecked={client.contacted} />
        Contacted
      </label>
      <label className="text-sm sm:col-span-2 lg:col-span-3">
        <span className="mb-1 block text-[var(--muted)]">Notes</span>
        <textarea
          name="notes"
          rows={3}
          className={field}
          defaultValue={client.notes ?? ""}
        />
      </label>
      <div className="flex items-center gap-3">
        <button type="submit" disabled={busy} className={btn}>
          {busy ? "Saving…" : "Save client"}
        </button>
        {notice ? <span className="text-sm text-emerald-800">{notice}</span> : null}
        {error ? <span className="text-sm text-rose-700">{error}</span> : null}
      </div>
    </form>
  );
}

export function PromoteWonLeadButton({
  leadId,
  organizationId,
  productId,
  wonValue,
}: {
  leadId: string;
  organizationId: string;
  productId: string;
  wonValue?: number | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function promote() {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        organizationId,
        productId,
        leadId,
        status: "Active",
        engagementStage: "Onboarding",
        contacted: true,
        lastContactedAt: new Date().toISOString(),
        contractValue: wonValue ?? null,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.status === 409 && data.id) {
      router.push(`/clients/${data.id}`);
      return;
    }
    if (!res.ok) {
      setMsg(data.error ?? "Failed");
      return;
    }
    router.push(`/clients/${data.id}`);
  }

  return (
    <div>
      <button type="button" disabled={busy} onClick={() => void promote()} className={btn}>
        {busy ? "Creating…" : "Add as existing client"}
      </button>
      {msg ? <p className="mt-1 text-xs text-rose-700">{msg}</p> : null}
    </div>
  );
}

export function ClientsTable({ rows }: { rows: ClientListItem[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="text-[11px] uppercase tracking-wider text-[var(--muted)]">
          <tr>
            <th className="pb-2 pr-3">Client</th>
            <th className="pb-2 pr-3">Product</th>
            <th className="pb-2 pr-3">Status</th>
            <th className="pb-2 pr-3">Engagement</th>
            <th className="pb-2 pr-3">Contacted</th>
            <th className="pb-2 pr-3">Next follow-up</th>
            <th className="pb-2">Owner</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border)]">
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="py-2 pr-3">
                <Link href={`/clients/${r.id}`} className="font-medium text-[var(--accent)]">
                  {r.orgName}
                </Link>
              </td>
              <td className="py-2 pr-3">{r.productName ?? "—"}</td>
              <td className="py-2 pr-3">
                <Badge tone={r.status === "Active" ? "ok" : r.status === "AtRisk" ? "warn" : "neutral"}>
                  {r.status}
                </Badge>
              </td>
              <td className="py-2 pr-3">{r.engagementStage ?? "—"}</td>
              <td className="py-2 pr-3">{r.contacted ? "Yes" : "No"}</td>
              <td className="py-2 pr-3">
                {r.nextFollowUpAt
                  ? new Date(r.nextFollowUpAt).toLocaleDateString("en-GB")
                  : "—"}
              </td>
              <td className="py-2">{r.ownerName ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

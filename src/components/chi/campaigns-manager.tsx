"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BusyButton, Spinner } from "@/components/chi/busy-button";

export type CampaignRow = {
  id: string;
  name: string;
  status: string;
  productId: string;
  productName: string;
  subject: string | null;
  hasBody: boolean;
  sendStatus: string; // none | draft | sending | failed
  sendError: string | null;
  sentAt: string | null;
  sendyListIds: string | null;
};

export type SendyInfo = {
  configured: boolean;
  /** Public Sendy base URL (no secrets) */
  url: string | null;
  defaults: {
    listId: string;
    brandId: string;
    fromName: string;
    fromEmail: string;
    replyTo: string;
  };
  /** list id → active subscribers */
  counts: Record<string, number | null>;
};

type Mode = "track" | "draft" | "send";

const EMPTY = {
  name: "",
  subject: "",
  fromName: "",
  fromEmail: "",
  replyTo: "",
  sendyListIds: "",
  sendyBrandId: "",
  htmlBody: "",
};

function sendBadge(c: CampaignRow) {
  if (c.sendStatus === "sending")
    return { text: c.sentAt ? `Sent ${new Date(c.sentAt).toLocaleDateString()}` : "Sent", cls: "bg-emerald-50 text-emerald-800" };
  if (c.sendStatus === "draft") return { text: "Sendy draft", cls: "bg-[#FEF3DD] text-[#8A5A00]" };
  if (c.sendStatus === "failed") return { text: "Send failed", cls: "bg-rose-50 text-rose-800" };
  return null;
}

export function CampaignsManager({
  initial,
  products,
  sendy,
}: {
  initial: CampaignRow[];
  products: { id: string; name: string }[];
  sendy: SendyInfo;
}) {
  const router = useRouter();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [emailMode, setEmailMode] = useState(sendy.configured);
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [form, setForm] = useState(EMPTY);

  const d = sendy.defaults;

  async function call(key: string, url: string, method: string, body: unknown) {
    setBusyKey(key);
    setMsg(null);
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };
      if (!res.ok) {
        setMsg({ ok: false, text: data.error ?? "Request failed" });
        router.refresh();
        setBusyKey(null);
        return false;
      }
      setMsg({ ok: true, text: data.message ?? "Done" });
      router.refresh();
      setBusyKey(null);
      return true;
    } catch {
      setMsg({ ok: false, text: "Network error — try again" });
      setBusyKey(null);
      return false;
    }
  }

  async function create(mode: Mode) {
    if (mode === "send") {
      const ok = window.confirm(
        "Send this email to every active subscriber on the chosen Sendy list(s)? This cannot be undone.",
      );
      if (!ok) return;
    }
    const ok = await call(`create-${mode}`, "/api/admin/chi/campaigns", "POST", {
      ...form,
      productId,
      mode,
    });
    if (ok) setForm(EMPTY);
  }

  async function sendExisting(c: CampaignRow, action: "send" | "draft") {
    if (action === "send") {
      const ok = window.confirm(
        `Send "${c.name}" to its Sendy list(s) now? This cannot be undone.`,
      );
      if (!ok) return;
    }
    await call(`${action}-${c.id}`, "/api/admin/chi/campaigns", "PATCH", {
      id: c.id,
      action,
    });
  }

  const nameOk = form.name.trim() && productId;
  const emailOk = emailMode && form.subject.trim() && form.htmlBody.trim();

  const listSummary = Object.entries(sendy.counts)
    .map(([id, n]) => `list ${id}: ${n ?? "—"} subscribers`)
    .join(" · ");

  return (
    <div className="space-y-6">
      <section
        className={`rounded-md border p-5 ${
          sendy.configured
            ? "border-emerald-200 bg-emerald-50/60"
            : "border-[#F0D9A8] bg-[#FEF3DD]/70"
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Sendy email</h2>
            <p className="mt-1 text-sm text-[#5C5557]">
              Campaigns on this page send through your Sendy account. Tick
              &quot;Email campaign through Sendy&quot; below to draft or send.
            </p>
          </div>
          <span
            className={`rounded-[3px] px-2 py-0.5 text-xs font-semibold ${
              sendy.configured
                ? "bg-emerald-100 text-emerald-900"
                : "bg-[#FEF3DD] text-[#8A5A00]"
            }`}
          >
            {sendy.configured ? "Connected" : "Not configured"}
          </span>
        </div>
        {sendy.configured ? (
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-[#7A7275]">
                Sendy URL
              </dt>
              <dd className="mt-0.5 font-medium break-all">
                {sendy.url || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-[#7A7275]">
                Default list
              </dt>
              <dd className="mt-0.5 font-medium">
                {d.listId || "—"}
                {d.listId && sendy.counts[d.listId] != null
                  ? ` · ${sendy.counts[d.listId]} active`
                  : ""}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-[#7A7275]">
                From
              </dt>
              <dd className="mt-0.5 font-medium">
                {d.fromName || d.fromEmail
                  ? `${d.fromName || "—"} <${d.fromEmail || "—"}>`
                  : "Set SENDY_FROM_NAME / SENDY_FROM_EMAIL"}
              </dd>
            </div>
            {listSummary ? (
              <div className="sm:col-span-2 lg:col-span-3">
                <dt className="text-xs font-semibold uppercase tracking-wide text-[#7A7275]">
                  Lists in use
                </dt>
                <dd className="mt-0.5 text-[#5C5557]">{listSummary}</dd>
              </div>
            ) : null}
          </dl>
        ) : (
          <p className="mt-3 text-sm text-[#5C5557]">
            Set <code className="text-xs">SENDY_URL</code>,{" "}
            <code className="text-xs">SENDY_API_KEY</code> and{" "}
            <code className="text-xs">SENDY_LIST_ID</code> in the environment
            to enable email campaigns here.
          </p>
        )}
      </section>

      <div className="rounded-md border border-[#E7E2E3] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-bold">New campaign</h2>
          {sendy.configured ? (
            <span className="text-xs font-semibold text-emerald-800">
              Ready to send via Sendy
            </span>
          ) : null}
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <input
            className="lp-field"
            placeholder="Campaign name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <select
            className="lp-field"
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <label className="mt-3 flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={emailMode}
            onChange={(e) => setEmailMode(e.target.checked)}
          />
          Email campaign through Sendy
        </label>

        {emailMode ? (
          <div className="mt-3 space-y-3">
            {!sendy.configured ? (
              <p className="text-sm text-[var(--red-flag)]">
                Set SENDY_URL and SENDY_API_KEY (and SENDY_LIST_ID) in the
                environment to send. You can still prepare the campaign.
              </p>
            ) : null}
            <input
              className="lp-field w-full"
              placeholder="Email subject"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
            />
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                className="lp-field"
                placeholder={`From name${d.fromName ? ` (${d.fromName})` : ""}`}
                value={form.fromName}
                onChange={(e) => setForm({ ...form, fromName: e.target.value })}
              />
              <input
                className="lp-field"
                placeholder={`From email${d.fromEmail ? ` (${d.fromEmail})` : ""}`}
                value={form.fromEmail}
                onChange={(e) => setForm({ ...form, fromEmail: e.target.value })}
              />
              <input
                className="lp-field"
                placeholder={`Reply-to${d.replyTo ? ` (${d.replyTo})` : ""}`}
                value={form.replyTo}
                onChange={(e) => setForm({ ...form, replyTo: e.target.value })}
              />
              <input
                className="lp-field"
                placeholder={`Sendy list IDs${d.listId ? ` (default ${d.listId})` : ""}`}
                value={form.sendyListIds}
                onChange={(e) => setForm({ ...form, sendyListIds: e.target.value })}
              />
              <input
                className="lp-field"
                placeholder={`Brand ID (drafts)${d.brandId ? ` (default ${d.brandId})` : ""}`}
                value={form.sendyBrandId}
                onChange={(e) => setForm({ ...form, sendyBrandId: e.target.value })}
              />
            </div>
            <textarea
              className="lp-field min-h-40 w-full font-mono text-sm"
              placeholder="Email body (HTML). Use [Name] for the subscriber's name."
              value={form.htmlBody}
              onChange={(e) => setForm({ ...form, htmlBody: e.target.value })}
            />
            {Object.keys(sendy.counts).length ? (
              <p className="text-xs text-[#5C5557]">
                Active subscribers:{" "}
                {Object.entries(sendy.counts)
                  .map(([id, n]) => `list ${id}: ${n ?? "—"}`)
                  .join(" · ")}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap gap-3">
          {emailMode ? (
            <>
              <BusyButton
                busy={busyKey === "create-draft"}
                idleLabel="Save as Sendy draft"
                busyLabel="Saving draft…"
                disabled={!nameOk || !emailOk || busyKey !== null || !sendy.configured}
                className="lp-btn lp-btn-ghost"
                onClick={() => void create("draft")}
              />
              <BusyButton
                busy={busyKey === "create-send"}
                idleLabel="Create & send via Sendy"
                busyLabel="Sending…"
                disabled={!nameOk || !emailOk || busyKey !== null || !sendy.configured}
                onClick={() => void create("send")}
              />
              <BusyButton
                busy={busyKey === "create-track"}
                idleLabel="Save only (don't send)"
                busyLabel="Saving…"
                disabled={!nameOk || busyKey !== null}
                className="lp-btn lp-btn-ghost"
                onClick={() => void create("track")}
              />
            </>
          ) : (
            <BusyButton
              busy={busyKey === "create-track"}
              idleLabel="Create"
              busyLabel="Creating…"
              disabled={!nameOk || busyKey !== null}
              onClick={() => void create("track")}
            />
          )}
        </div>
        {msg ? (
          <p
            role="status"
            className={`mt-3 text-sm font-medium ${
              msg.ok ? "text-emerald-700" : "text-[var(--red-flag)]"
            }`}
          >
            {msg.text}
          </p>
        ) : null}
      </div>

      <ul className="space-y-2">
        {initial.map((c) => {
          const badge = sendBadge(c);
          return (
            <li
              key={c.id}
              className="rounded-md border border-[#E7E2E3] bg-white px-4 py-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    {c.name}{" "}
                    {badge ? (
                      <span className={`ml-1 rounded-[3px] px-2 py-0.5 text-xs font-semibold ${badge.cls}`}>
                        {badge.text}
                      </span>
                    ) : null}
                  </p>
                  <p className="text-sm text-[#5C5557]">
                    {c.productName} · {c.status}
                    {c.subject ? ` · “${c.subject}”` : ""}
                  </p>
                  {c.sendError ? (
                    <p className="mt-1 text-xs text-[var(--red-flag)]">{c.sendError}</p>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {c.hasBody && c.sendStatus !== "sending" ? (
                    <button
                      type="button"
                      disabled={busyKey !== null || !sendy.configured}
                      onClick={() => void sendExisting(c, "send")}
                      className="inline-flex items-center gap-1.5 rounded-[3px] bg-[var(--blue)] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      {busyKey === `send-${c.id}` ? <Spinner className="h-3.5 w-3.5" /> : null}
                      {busyKey === `send-${c.id}` ? "Sending…" : "Send via Sendy"}
                    </button>
                  ) : null}
                  {["Active", "Paused", "Done"].map((s) => {
                    const key = `status-${c.id}-${s}`;
                    return (
                      <button
                        key={s}
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() =>
                          void call(key, "/api/admin/chi/campaigns", "PATCH", {
                            id: c.id,
                            status: s,
                          })
                        }
                        className={`inline-flex items-center gap-1.5 rounded-[3px] px-3 py-1.5 text-xs font-semibold disabled:opacity-60 ${
                          c.status === s
                            ? "bg-[var(--ink)] text-white"
                            : "border border-[#D4CDCF]"
                        }`}
                      >
                        {busyKey === key ? <Spinner className="h-3 w-3" /> : null}
                        {s}
                      </button>
                    );
                  })}
                </div>
              </div>
            </li>
          );
        })}
        {initial.length === 0 ? (
          <li className="text-sm text-[#5C5557]">No campaigns yet.</li>
        ) : null}
      </ul>
    </div>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Product = { id: string; name: string; code: string };
type Engager = {
  id: string;
  platform: string;
  authorName: string | null;
  authorHandle: string | null;
  commentText: string | null;
  isDemoRequest: boolean;
  status: string;
  source: string | null;
  productName: string;
};

export function SocialAdmin({
  products,
  engagers,
  bufferConfigured,
}: {
  products: Product[];
  engagers: Engager[];
  bufferConfigured: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    productId: products[0]?.id || "",
    platform: "linkedin",
    authorName: "",
    authorHandle: "",
    commentText: "",
    isDemoRequest: false,
  });

  async function syncBuffer() {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/integrations/buffer/sync", { method: "POST" });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setMsg(data.error || "Buffer sync failed");
      return;
    }
    setMsg(
      `Synced ${data.channels} channels, ${data.posts} posts. Seeded ${data.engagersSeeded} review stubs.`,
    );
    router.refresh();
  }

  async function addEngager() {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/admin/chi/social", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setMsg(data.error || "Could not add engager");
      return;
    }
    setForm({ ...form, authorName: "", authorHandle: "", commentText: "" });
    setMsg("Engager added — sellers see it on Social.");
    router.refresh();
  }

  async function dismiss(id: string) {
    await fetch("/api/admin/chi/social", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "dismissed" }),
    });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <section className="rounded-md border border-[#E7E2E3] bg-white p-5">
        <h2 className="text-lg font-bold">Buffer</h2>
        <p className="mt-1 text-sm text-[#5C5557]">
          Free Buffer = 3 platforms per login, so each product often needs{" "}
          <strong>2 keys</strong> (e.g. LinkedIn/FB/IG + X/Pinterest). For 3
          products that is 6 keys — use{" "}
          <code className="text-xs">BUFFER_API_KEY_VF</code>,{" "}
          <code className="text-xs">BUFFER_API_KEY_VF_2</code>,{" "}
          <code className="text-xs">BUFFER_API_KEY_GM</code>, … Sync pulls all
          accounts. Sellers still need Add engager for real people.
        </p>
        <p className="mt-2 text-sm">
          Status:{" "}
          <strong>{bufferConfigured ? "API key(s) set" : "Not configured"}</strong>
          {!bufferConfigured
            ? " — set BUFFER_API_KEY / BUFFER_API_KEY_2"
            : null}
        </p>
        <button
          type="button"
          disabled={busy || !bufferConfigured}
          onClick={() => void syncBuffer()}
          className="lp-btn lp-btn-amber mt-4 disabled:opacity-50"
        >
          {busy ? "Syncing…" : "Sync Buffer posts"}
        </button>
      </section>

      <section className="rounded-md border border-[#E7E2E3] bg-white p-5">
        <h2 className="text-lg font-bold">Add engager</h2>
        <p className="mt-1 text-sm text-[#5C5557]">
          Paste a comment / demo request from LinkedIn, X, etc. Sellers pick it up
          on Social → Add to Work.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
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
          <select
            className="lp-field"
            value={form.platform}
            onChange={(e) => setForm({ ...form, platform: e.target.value })}
          >
            <option value="linkedin">linkedin</option>
            <option value="x">x</option>
            <option value="instagram">instagram</option>
            <option value="facebook">facebook</option>
          </select>
          <input
            className="lp-field"
            placeholder="Author name"
            value={form.authorName}
            onChange={(e) => setForm({ ...form, authorName: e.target.value })}
          />
          <input
            className="lp-field"
            placeholder="Handle (optional)"
            value={form.authorHandle}
            onChange={(e) => setForm({ ...form, authorHandle: e.target.value })}
          />
          <textarea
            className="lp-field sm:col-span-2 min-h-[88px]"
            placeholder="Comment / message"
            value={form.commentText}
            onChange={(e) => setForm({ ...form, commentText: e.target.value })}
          />
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              checked={form.isDemoRequest}
              onChange={(e) =>
                setForm({ ...form, isDemoRequest: e.target.checked })
              }
            />
            Mark as demo request
          </label>
        </div>
        <button
          type="button"
          disabled={busy || !form.commentText.trim() || !form.productId}
          onClick={() => void addEngager()}
          className="lp-btn lp-btn-amber mt-4 disabled:opacity-50"
        >
          Add to Social queue
        </button>
      </section>

      {msg ? (
        <p className="text-sm font-medium text-[var(--blue)]">{msg}</p>
      ) : null}

      <section className="rounded-md border border-[#E7E2E3] bg-white p-5">
        <h2 className="text-lg font-bold">Queue ({engagers.length})</h2>
        <ul className="mt-4 space-y-3">
          {engagers.length === 0 ? (
            <li className="text-sm text-[#5C5557]">No engagers yet.</li>
          ) : (
            engagers.map((e) => (
              <li
                key={e.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-[3px] border border-[#F0E8EA] px-4 py-3"
              >
                <div>
                  {e.isDemoRequest ? (
                    <span className="chi-pill bg-[var(--orange)] text-white">
                      Demo request
                    </span>
                  ) : null}
                  <p className="mt-1 font-semibold">
                    {e.authorName || e.authorHandle || "Unknown"}
                  </p>
                  <p className="text-sm text-[#5C5557] whitespace-pre-wrap">
                    {e.commentText}
                  </p>
                  <p className="mt-1 text-xs text-[#7A7275]">
                    {e.productName} · {e.platform} · {e.source || "manual"} ·{" "}
                    {e.status}
                  </p>
                </div>
                {e.status !== "dismissed" && e.status !== "added_to_work" ? (
                  <button
                    type="button"
                    className="text-sm font-semibold text-[var(--red-flag)]"
                    onClick={() => void dismiss(e.id)}
                  >
                    Dismiss
                  </button>
                ) : null}
              </li>
            ))
          )}
        </ul>
      </section>
    </div>
  );
}

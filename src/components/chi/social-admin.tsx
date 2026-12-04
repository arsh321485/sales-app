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
type BufferPostRow = {
  id: string;
  platform: string;
  channelName: string | null;
  productCode: string | null;
  text: string | null;
  externalLink: string | null;
  sentAt: string | null;
  comments: number;
  reactions: number;
  impressions: number;
  reach: number;
  clicks: number;
  shares: number;
  reposts: number;
  accountLabel: string | null;
};

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <span className="inline-flex items-baseline gap-1 rounded-[3px] bg-[#F7F2F3] px-2 py-1 text-xs text-[#5C5557]">
      <span className="font-bold tabular-nums text-[#1A1516]">{value}</span>
      {label}
    </span>
  );
}

export function SocialAdmin({
  products,
  engagers,
  bufferPosts,
  bufferConfigured,
}: {
  products: Product[];
  engagers: Engager[];
  bufferPosts: BufferPostRow[];
  bufferConfigured: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [platformFilter, setPlatformFilter] = useState("all");
  const [productFilter, setProductFilter] = useState("all");
  const [form, setForm] = useState({
    productId: products[0]?.id || "",
    platform: "linkedin",
    authorName: "",
    authorHandle: "",
    commentText: "",
    isDemoRequest: false,
  });

  const filteredPosts = bufferPosts.filter((p) => {
    if (platformFilter !== "all" && p.platform !== platformFilter) return false;
    if (productFilter !== "all" && (p.productCode || "") !== productFilter)
      return false;
    return true;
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
      `Synced ${data.channels} channels, ${data.posts} posts (saved ${data.upserted}).`,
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
          Sync pulls every sent post with comments, likes/reactions, impressions,
          reach, clicks, shares, and reposts. Buffer does not expose who commented
          — use Add engager below for real people sellers should contact.
        </p>
        <p className="mt-2 text-sm">
          Status:{" "}
          <strong>{bufferConfigured ? "API key(s) set" : "Not configured"}</strong>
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

      {msg ? (
        <p className="text-sm font-medium text-[var(--blue)]">{msg}</p>
      ) : null}

      <section className="rounded-md border border-[#E7E2E3] bg-white p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">
              Buffer posts ({filteredPosts.length}
              {filteredPosts.length !== bufferPosts.length
                ? ` of ${bufferPosts.length}`
                : ""}
              )
            </h2>
            <p className="mt-1 text-sm text-[#5C5557]">
              All synced posts with engagement stats. Sync again to refresh
              numbers.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              className="lp-field"
              value={productFilter}
              onChange={(e) => setProductFilter(e.target.value)}
            >
              <option value="all">All products</option>
              {products.map((p) => (
                <option key={p.id} value={p.code}>
                  {p.code}
                </option>
              ))}
            </select>
            <select
              className="lp-field"
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
            >
              <option value="all">All platforms</option>
              <option value="linkedin">linkedin</option>
              <option value="x">x</option>
              <option value="instagram">instagram</option>
              <option value="facebook">facebook</option>
              <option value="pinterest">pinterest</option>
            </select>
          </div>
        </div>

        <ul className="mt-4 space-y-3">
          {filteredPosts.length === 0 ? (
            <li className="text-sm text-[#5C5557]">
              {bufferPosts.length === 0
                ? "No posts yet — run Sync Buffer posts."
                : "No posts match these filters."}
            </li>
          ) : (
            filteredPosts.map((p) => (
              <li
                key={p.id}
                className="rounded-[3px] border border-[#F0E8EA] px-4 py-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#7A7275]">
                      {(p.productCode || "—") +
                        " · " +
                        p.platform +
                        (p.channelName ? ` · ${p.channelName}` : "")}
                      {p.accountLabel ? ` · ${p.accountLabel}` : ""}
                    </p>
                    {p.sentAt ? (
                      <p className="mt-0.5 text-xs text-[#7A7275]">
                        {new Date(p.sentAt).toLocaleString()}
                      </p>
                    ) : null}
                  </div>
                  {p.externalLink ? (
                    <a
                      href={p.externalLink}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sm font-semibold text-[var(--blue)]"
                    >
                      Open post
                    </a>
                  ) : null}
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm text-[#1A1516]">
                  {p.text || "(no text)"}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Stat label="comments" value={p.comments} />
                  <Stat label="likes / reactions" value={p.reactions} />
                  <Stat label="shares" value={p.shares} />
                  <Stat label="reposts" value={p.reposts} />
                  <Stat label="impressions" value={p.impressions} />
                  <Stat label="reach" value={p.reach} />
                  <Stat label="clicks" value={p.clicks} />
                </div>
              </li>
            ))
          )}
        </ul>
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

      <section className="rounded-md border border-[#E7E2E3] bg-white p-5">
        <h2 className="text-lg font-bold">
          People queue ({engagers.length})
        </h2>
        <p className="mt-1 text-sm text-[#5C5557]">
          Real engagers for sellers — not Buffer post stubs.
        </p>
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

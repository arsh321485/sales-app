import { prisma } from "@/lib/db";
import { requireCheckedIn } from "@/lib/auth";
import { RATE_CARD_USD } from "@/lib/customerchi";

export const dynamic = "force-dynamic";

const tone: Record<string, string> = {
  in_review: "bg-amber-50 text-amber-900",
  approved: "bg-emerald-50 text-emerald-800",
  rejected: "bg-rose-50 text-rose-800",
  on_hold_kyu: "bg-sky-50 text-sky-900",
  paid: "bg-[var(--blue)]/10 text-[var(--blue)]",
};

export default async function EarningsPage() {
  const user = await requireCheckedIn();
  const rows = await prisma.deliverable.findMany({
    where: { sellerId: user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const totals = rows.reduce(
    (acc, r) => {
      acc[r.status] = (acc[r.status] ?? 0) + r.amountUsd;
      return acc;
    },
    {} as Record<string, number>,
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--orange)]">
          Seller · Earnings
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">Deliverables</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Weekly payout on Thursday — only when KYU is verified. Your KYU:{" "}
          <strong>{user.kyuStatus}</strong>
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {["in_review", "approved", "on_hold_kyu", "paid", "rejected"].map((s) => (
          <div key={s} className="chi-card p-4">
            <p className="text-[11px] font-semibold uppercase text-[var(--muted)]">
              {s.replace(/_/g, " ")}
            </p>
            <p className="mt-1 text-2xl font-bold">${(totals[s] ?? 0).toFixed(0)}</p>
          </div>
        ))}
      </div>

      <section className="chi-card p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--muted)]">
          Rate card (USD)
        </h2>
        <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(RATE_CARD_USD).map(([k, v]) => (
            <li key={k} className="flex justify-between border-b border-[var(--border)] py-1">
              <span>{k.replace(/_/g, " ")}</span>
              <span className="font-semibold">${v}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="chi-card overflow-x-auto p-5">
        <table className="w-full text-left text-sm">
          <thead className="text-[11px] uppercase text-[var(--muted)]">
            <tr>
              <th className="pb-2 pr-3">Type</th>
              <th className="pb-2 pr-3">Amount</th>
              <th className="pb-2 pr-3">Status</th>
              <th className="pb-2">Created</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="py-2 pr-3">{r.type.replace(/_/g, " ")}</td>
                <td className="py-2 pr-3 font-semibold">${r.amountUsd}</td>
                <td className="py-2 pr-3">
                  <span className={`chi-pill ${tone[r.status] ?? "bg-slate-100"}`}>
                    {r.status.replace(/_/g, " ")}
                  </span>
                </td>
                <td className="py-2">{r.createdAt.toLocaleString("en-GB")}</td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-6 text-[var(--muted)]">
                  No deliverables yet — complete discovery, demo or signup on Work.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>
    </div>
  );
}

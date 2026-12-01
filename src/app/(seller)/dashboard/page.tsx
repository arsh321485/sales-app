import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireCheckedIn } from "@/lib/auth";
import { CYCLE_STEPS } from "@/lib/customerchi";

export const dynamic = "force-dynamic";

export default async function SellerDashboardPage() {
  const user = await requireCheckedIn();

  const leads = await prisma.lead.findMany({
    where: { isDeleted: false, ownerId: user.id },
    include: { organization: true, product: true },
    orderBy: { updatedAt: "desc" },
  });

  const byProduct = new Map<
    string,
    { name: string; total: number; clients: number; steps: Record<string, number> }
  >();
  for (const l of leads) {
    const cur = byProduct.get(l.productId) ?? {
      name: l.product.name,
      total: 0,
      clients: 0,
      steps: {},
    };
    cur.total += 1;
    if (l.workList === "Client") cur.clients += 1;
    cur.steps[l.cycleStep] = (cur.steps[l.cycleStep] ?? 0) + 1;
    byProduct.set(l.productId, cur);
  }

  const overdue = leads.filter(
    (l) => l.nextFollowUpAt && l.nextFollowUpAt < new Date() && l.workList === "Prospect",
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--orange)]">
          Seller · Dashboard
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">Your numbers</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          By product — pipeline, clients won, and lead tracking.
        </p>
      </div>

      {overdue.length > 0 ? (
        <div className="chi-flag">
          {overdue.length} overdue follow-up{overdue.length > 1 ? "s" : ""} — shown first
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[...byProduct.values()].map((p) => (
          <div key={p.name} className="chi-card p-5">
            <h2 className="text-lg font-bold">{p.name}</h2>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <div>
                <dt className="text-[var(--muted)]">In pipeline</dt>
                <dd className="text-2xl font-bold">{p.total}</dd>
              </div>
              <div>
                <dt className="text-[var(--muted)]">Clients won</dt>
                <dd className="text-2xl font-bold">{p.clients}</dd>
              </div>
            </dl>
            <ul className="mt-3 space-y-1 text-xs text-[var(--muted)]">
              {CYCLE_STEPS.map((s) => (
                <li key={s.id} className="flex justify-between">
                  <span>{s.label}</span>
                  <span className="font-semibold text-[var(--ink)]">
                    {p.steps[s.id] ?? 0}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {byProduct.size === 0 ? (
          <div className="chi-card p-5 text-sm text-[var(--muted)]">
            No leads yet.{" "}
            <Link href="/work" className="text-[var(--blue)]">
              Open Work
            </Link>
          </div>
        ) : null}
      </div>

      <section className="chi-card overflow-x-auto p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--muted)]">
          Lead tracking
        </h2>
        <table className="mt-3 w-full text-left text-sm">
          <thead className="text-[11px] uppercase text-[var(--muted)]">
            <tr>
              <th className="pb-2 pr-3">Company</th>
              <th className="pb-2 pr-3">Product</th>
              <th className="pb-2 pr-3">Stage</th>
              <th className="pb-2 pr-3">Next</th>
              <th className="pb-2">Follow-up</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {[...overdue, ...leads.filter((l) => !overdue.includes(l))]
              .slice(0, 40)
              .map((l) => (
                <tr key={l.id}>
                  <td className="py-2 pr-3">
                    <Link href={`/work?lead=${l.id}`} className="font-medium text-[var(--blue)]">
                      {l.organization.orgName}
                    </Link>
                  </td>
                  <td className="py-2 pr-3">{l.product.name}</td>
                  <td className="py-2 pr-3">
                    {CYCLE_STEPS.find((s) => s.id === l.cycleStep)?.label ?? l.cycleStep}
                  </td>
                  <td className="py-2 pr-3">{l.nextAction ?? "—"}</td>
                  <td className="py-2">
                    {l.nextFollowUpAt
                      ? l.nextFollowUpAt.toLocaleDateString("en-GB")
                      : "—"}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

import { prisma } from "@/lib/db";
import { requireManager } from "@/lib/auth";
import { PageHeader, Panel, StatCard } from "@/components/ui";
import {
  DeleteTargetButton,
  ProductTargetForm,
} from "@/components/product-target-form";

export const dynamic = "force-dynamic";

export default async function RevenuePage() {
  await requireManager();
  const year = new Date().getFullYear();

  const [targets, products, wonAgg] = await Promise.all([
    prisma.revenueTarget.findMany({
      where: { year },
      include: { product: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.product.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
    prisma.lead.aggregate({
      where: {
        isDeleted: false,
        salesStage: "Won",
        closedAt: { gte: new Date(`${year}-01-01`) },
      },
      _sum: { wonValue: true },
      _count: { _all: true },
    }),
  ]);

  return (
    <div>
      <PageHeader
        title="Revenue targets"
        description={`${year} targets vs closed-won. Set product-wise targets here or inside each product workspace.`}
      />
      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <StatCard label="Won deals YTD" value={wonAgg._count._all} />
        <StatCard
          label="Won value YTD"
          value={
            wonAgg._sum.wonValue != null
              ? `₹${wonAgg._sum.wonValue.toLocaleString("en-IN")}`
              : "—"
          }
        />
      </div>

      <Panel title="Configured targets" className="mb-6">
        <ul className="space-y-2 text-sm">
          {targets.map((t) => (
            <li key={t.id} className="flex justify-between gap-2">
              <span>
                {t.periodType} · {t.scopeType}
                {t.product ? ` · ${t.product.name}` : ""}
                {t.quarter ? ` · Q${t.quarter}` : ""}
                {t.month ? ` · M${t.month}` : ""}
              </span>
              <span className="flex items-center gap-2 font-medium">
                {t.currency} {t.amount.toLocaleString("en-IN")}
                <DeleteTargetButton id={t.id} />
              </span>
            </li>
          ))}
          {targets.length === 0 ? (
            <li className="text-[var(--muted)]">No revenue targets configured yet.</li>
          ) : null}
        </ul>
      </Panel>

      <Panel title="Add product target">
        {products.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">Add products in Settings first.</p>
        ) : (
          <div className="space-y-6">
            {products.map((p) => (
              <div key={p.id}>
                <h3 className="mb-2 text-sm font-medium text-[var(--ink)]">{p.name}</h3>
                <ProductTargetForm productId={p.id} year={year} />
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}

import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser, isManagerRole } from "@/lib/auth";
import { leadScopeWhere } from "@/lib/scope";
import { Badge, PageHeader, Panel, StatCard } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function ProductsHubPage() {
  const user = await requireUser();
  const manager = isManagerRole(user.role);
  const year = new Date().getFullYear();
  const scope = leadScopeWhere(user);

  const products = await prisma.product.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
  });

  const cards = await Promise.all(
    products.map(async (p) => {
      const [leadCount, wonCount, wonSum, openCount, target] = await Promise.all([
        prisma.lead.count({
          where: { isDeleted: false, productId: p.id, ...scope },
        }),
        prisma.lead.count({
          where: {
            isDeleted: false,
            productId: p.id,
            salesStage: "Won",
            ...scope,
          },
        }),
        prisma.lead.aggregate({
          where: {
            isDeleted: false,
            productId: p.id,
            salesStage: "Won",
            closedAt: { gte: new Date(`${year}-01-01`) },
            ...scope,
          },
          _sum: { wonValue: true },
        }),
        prisma.lead.count({
          where: {
            isDeleted: false,
            productId: p.id,
            salesStage: { notIn: ["Won", "Lost"] },
            ...scope,
          },
        }),
        prisma.revenueTarget.findFirst({
          where: { productId: p.id, year, scopeType: "product" },
          orderBy: { createdAt: "desc" },
        }),
      ]);
      const wonValue = wonSum._sum.wonValue ?? 0;
      const targetAmt = target?.amount ?? null;
      const progress =
        targetAmt && targetAmt > 0
          ? Math.min(100, Math.round((wonValue / targetAmt) * 100))
          : null;
      return { product: p, leadCount, wonCount, openCount, wonValue, targetAmt, progress };
    }),
  );

  return (
    <div>
      <PageHeader
        title="Product workspaces"
        description="Separate tabs per product for targets, leads, prospects, and progress."
      />

      {cards.length === 0 ? (
        <Panel>
          <p className="text-sm text-[var(--muted)]">
            No active products.{" "}
            {manager ? (
              <Link href="/admin" className="text-[var(--accent)]">
                Add products in Settings
              </Link>
            ) : (
              "Ask an admin to add products."
            )}
          </p>
        </Panel>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map(
            ({ product, leadCount, wonCount, openCount, wonValue, targetAmt, progress }) => (
              <Link
                key={product.id}
                href={`/products/${product.id}`}
                className="block rounded-xl border border-[var(--border)] bg-white/70 p-4 shadow-[0_1px_0_rgba(20,40,60,0.04)] transition hover:border-[var(--accent)]/40"
              >
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-[family-name:var(--font-display)] text-xl text-[var(--ink)]">
                      {product.name}
                    </h2>
                    <p className="text-xs text-[var(--muted)]">
                      Code {product.code} · prefix {product.prefix}
                    </p>
                  </div>
                  <Badge tone="accent">{product.code}</Badge>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <StatCard label="Leads" value={leadCount} />
                  <StatCard label="Open pipeline" value={openCount} />
                  <StatCard label="Won" value={wonCount} />
                  <StatCard
                    label={`${year} won ₹`}
                    value={wonValue ? wonValue.toLocaleString("en-IN") : "—"}
                  />
                </div>
                {targetAmt != null ? (
                  <div className="mt-3">
                    <div className="mb-1 flex justify-between text-xs text-[var(--muted)]">
                      <span>Target progress</span>
                      <span>
                        {progress ?? 0}% of ₹{targetAmt.toLocaleString("en-IN")}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-[var(--accent)]"
                        style={{ width: `${progress ?? 0}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-[var(--muted)]">No product target set for {year}</p>
                )}
              </Link>
            ),
          )}
        </div>
      )}
    </div>
  );
}

import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/auth";
import {
  productComparison,
  resolveScope,
  scopeTotals,
  sellerStats,
  sellerWhere,
  sumSellerStats,
  withParams,
} from "@/lib/admin-stats";
import { AdminShell } from "@/components/chi/admin-shell";
import { DeliverableDecide } from "@/components/chi/deliverable-decide";
import {
  ActivityOverview,
  ProductCompareTable,
} from "@/components/chi/activity-overview";
import { EmptyNote, Section, StatLink } from "@/components/chi/admin-ui";

export const dynamic = "force-dynamic";

export default async function SuperAdminHomePage() {
  const user = await requireSuperAdmin();
  const scope = await resolveScope(user, null);

  const sellers = await prisma.user.findMany({
    where: sellerWhere(scope),
    include: { certifications: { include: { product: { select: { code: true } } } } },
  });

  const [totals, stats, compare, admins, deliverables, modules] =
    await Promise.all([
      scopeTotals(scope),
      sellerStats(sellers, scope.productIds),
      productComparison(scope.products),
      prisma.productAdminAssignment.count(),
      prisma.deliverable.findMany({
        where: { status: { in: ["in_review", "on_hold_kyu"] } },
        include: { seller: true },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      prisma.trainingModule.findMany({
        where: { productId: { in: scope.allIds.length ? scope.allIds : ["none"] } },
        orderBy: [{ productId: "asc" }, { order: "asc" }],
        select: { id: true, productId: true, order: true, title: true },
      }),
    ]);

  const today = sumSellerStats(stats, "today");
  const modulesByProduct = new Map<string, typeof modules>();
  for (const m of modules) {
    const list = modulesByProduct.get(m.productId) ?? [];
    list.push(m);
    modulesByProduct.set(m.productId, list);
  }

  return (
    <AdminShell eyebrow="Super admin · Overview" title="Everything">
      <p className="text-[15px] text-[#5C5557]">
        Platform-wide view across every product. Click any card to open the
        detail screen.
      </p>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatLink
          label="Total sellers"
          value={totals.sellers}
          href="/admin/sellers"
          hint="Seller overview"
        />
        <StatLink
          label="Total products"
          value={totals.products}
          href="/admin/products"
          hint="Products and selling kit"
        />
        <StatLink
          label="Total prospects"
          value={totals.prospects}
          href="/admin/prospects"
          hint="Prospect data"
        />
        <StatLink
          label="Total clients"
          value={totals.clients}
          href="/admin/clients"
        />
      </div>

      <Section
        title="Seller activity overview"
        action={
          <Link
            href="/admin/performance"
            className="text-sm font-semibold text-[var(--blue)] hover:underline"
          >
            Seller performance →
          </Link>
        }
      >
        <ActivityOverview
          totals={today}
          period="today"
          periodLabel="Today"
        />
      </Section>

      <Section
        title="Compare products"
        action={
          <Link
            href="/admin/products"
            className="text-sm font-semibold text-[var(--blue)] hover:underline"
          >
            All products →
          </Link>
        }
      >
        {compare.length ? (
          <ProductCompareTable rows={compare} />
        ) : (
          <EmptyNote>No active products yet.</EmptyNote>
        )}
      </Section>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatLink
          label="KYU queue"
          value={totals.kyuQueue}
          href="/admin/kyu"
          tone={totals.kyuQueue ? "orange" : "blue"}
        />
        <StatLink
          label="Deliverables open"
          value={totals.deliverablesOpen}
          href="#deliverables"
        />
        <StatLink
          label="Payouts waiting"
          value={totals.payoutsWaiting}
          href="/admin/payouts"
        />
        <StatLink
          label="Admin assignments"
          value={admins}
          href="/admin/product-admins"
          hint="Product admins"
        />
      </div>

      <Section
        title="Training modules by product"
        action={
          <Link
            href="/admin/training"
            className="text-sm font-semibold text-[var(--blue)] hover:underline"
          >
            Manage training →
          </Link>
        }
      >
        {scope.products.length === 0 ? (
          <EmptyNote>No products yet.</EmptyNote>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {scope.products.map((p) => {
              const list = modulesByProduct.get(p.id) ?? [];
              return (
                <li
                  key={p.id}
                  className="rounded-[3px] border border-[#E7E2E3] px-4 py-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold">
                      {p.code} · {p.label}
                    </p>
                    <Link
                      href={withParams("/admin/training", { product: p.id })}
                      className="text-sm font-semibold text-[var(--blue)] hover:underline"
                    >
                      {list.length ? `${list.length} modules` : "Add modules"}
                    </Link>
                  </div>
                  {list.length ? (
                    <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-sm text-[#5C5557]">
                      {list.map((m) => (
                        <li key={m.id}>{m.title}</li>
                      ))}
                    </ol>
                  ) : (
                    <p className="mt-2 text-sm text-[var(--red-flag)]">
                      Training modules missing — create them so sellers can
                      certify.
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <section
        id="deliverables"
        className="rounded-md border border-[#E7E2E3] bg-white p-5 sm:p-6"
      >
        <h2 className="text-xl font-bold">Deliverables — approve or reject</h2>
        <ul className="mt-5 space-y-3">
          {deliverables.length === 0 ? (
            <li className="text-sm text-[#5C5557]">Nothing waiting right now.</li>
          ) : (
            deliverables.map((d) => (
              <li
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[3px] border border-[#F0E8EA] px-4 py-3"
              >
                <div>
                  <p className="font-semibold">
                    {d.type} · ${d.amountUsd}
                  </p>
                  <p className="text-sm text-[#5C5557]">
                    {d.seller?.name ?? "Seller"} · {d.status.replace(/_/g, " ")} ·
                    KYU {d.seller?.kyuStatus}
                  </p>
                </div>
                <DeliverableDecide id={d.id} />
              </li>
            ))
          )}
        </ul>
      </section>
    </AdminShell>
  );
}

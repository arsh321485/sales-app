import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireProductAdmin } from "@/lib/auth";
import {
  resolveScope,
  scopeTotals,
  sellerStats,
  sellerWhere,
  sumSellerStats,
  withParams,
} from "@/lib/admin-stats";
import { DeliverableDecide } from "@/components/chi/deliverable-decide";
import { AdminShell } from "@/components/chi/admin-shell";
import {
  ActivityOverview,
  PlanProgress,
} from "@/components/chi/activity-overview";
import {
  EmptyNote,
  ProductSelector,
  Section,
  StatLink,
} from "@/components/chi/admin-ui";

export const dynamic = "force-dynamic";

export default async function ProductAdminOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string }>;
}) {
  const user = await requireProductAdmin();
  const sp = await searchParams;
  const scope = await resolveScope(user, sp.product);

  const sellers = await prisma.user.findMany({
    where: sellerWhere(scope),
    include: { certifications: { include: { product: { select: { code: true } } } } },
  });

  const [totals, stats, deliverables, assignments] = await Promise.all([
    scopeTotals(scope),
    sellerStats(sellers, scope.productIds),
    prisma.deliverable.findMany({
      where: {
        productId: { in: scope.productIds },
        status: { in: ["in_review", "on_hold_kyu"] },
      },
      include: { seller: true },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.productAdminAssignment.findMany({
      where: { userId: user.id },
      include: { product: true },
    }),
  ]);

  const today = sumSellerStats(stats, "today");
  const week = sumSellerStats(stats, "week");
  const pid = scope.selectedId;

  if (scope.products.length === 0) {
    return (
      <AdminShell eyebrow="Product admin · Overview" title="Your products">
        <EmptyNote>
          No products are assigned to your account yet. Ask the super admin to
          assign you under Product admins.
        </EmptyNote>
      </AdminShell>
    );
  }

  return (
    <AdminShell eyebrow="Product admin · Overview" title="Your products">
      <p className="text-[15px] text-[#5C5557]">
        {assignments.length
          ? assignments
              .map((a) => `${a.product.slug || a.product.name} (${a.coverage})`)
              .join(" · ")
          : "Assigned products"}
      </p>

      <ProductSelector
        basePath="/admin/overview"
        products={scope.products}
        selectedId={scope.selectedId}
        allLabel="All my products"
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatLink
          label="Total sellers"
          value={totals.sellers}
          href={withParams("/admin/sellers", { product: pid })}
          hint="Seller management"
        />
        <StatLink
          label="Total products"
          value={totals.products}
          href={withParams("/admin/products", { product: pid })}
          hint="Products and kit"
        />
        <StatLink
          label="Total prospects"
          value={totals.prospects}
          href={withParams("/admin/prospects", { product: pid })}
        />
        <StatLink
          label="Total clients"
          value={totals.clients}
          href={withParams("/admin/clients", { product: pid })}
        />
      </div>

      <Section
        title="Seller activity overview"
        action={
          <Link
            href={withParams("/admin/performance", { product: pid })}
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
          productId={pid}
        />
      </Section>

      <Section
        title="Seller plan progress (today)"
        action={
          <Link
            href={withParams("/admin/tasks", {})}
            className="text-sm font-semibold text-[var(--blue)] hover:underline"
          >
            Day plans →
          </Link>
        }
      >
        <PlanProgress rows={stats} />
      </Section>

      <Section title="This week at a glance">
        <ActivityOverview
          totals={week}
          period="week"
          periodLabel="This week (Mon–Sun)"
          productId={pid}
        />
      </Section>

      <div className="grid gap-3 sm:grid-cols-3">
        <StatLink
          label="KYU queue"
          value={totals.kyuQueue}
          href="/admin/kyu"
          tone={totals.kyuQueue ? "orange" : "blue"}
        />
        <StatLink
          label="Payouts to approve"
          value={totals.payoutsWaiting}
          href="/admin/payouts"
        />
        <StatLink
          label="Deliverables open"
          value={totals.deliverablesOpen}
          href="#deliverables"
        />
      </div>

      <p className="text-sm text-[#5C5557]">
        Shortcuts:{" "}
        {[
          ["/admin/goals", "Goals"],
          ["/admin/campaigns", "Campaigns"],
          ["/admin/products", "Products and kit"],
          ["/admin/social", "Social media"],
          ["/admin/sellers", "Seller management"],
          ["/admin/payouts", "Run payouts"],
        ].map(([href, label], i) => (
          <span key={href}>
            {i ? " · " : null}
            <Link
              href={href}
              className="font-semibold text-[var(--blue)] underline-offset-2 hover:underline"
            >
              {label}
            </Link>
          </span>
        ))}
      </p>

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

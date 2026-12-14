import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireManager } from "@/lib/auth";
import {
  productComparison,
  resolveScope,
  sellerStats,
  sellerWhere,
  sumSellerStats,
  withParams,
} from "@/lib/admin-stats";
import { AdminShell } from "@/components/chi/admin-shell";
import {
  ActivityOverview,
  PlanProgress,
  ProductCompareTable,
  SellerPerformanceTable,
} from "@/components/chi/activity-overview";
import { ProductSelector, Section } from "@/components/chi/admin-ui";

export const dynamic = "force-dynamic";

export default async function AdminPerformancePage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string; period?: string; focus?: string }>;
}) {
  const user = await requireManager();
  const sp = await searchParams;
  const scope = await resolveScope(user, sp.product);
  const period = sp.period === "week" ? "week" : "today";
  const focus = sp.focus ?? null;

  const sellers = await prisma.user.findMany({
    where: sellerWhere(scope),
    include: {
      certifications: { include: { product: { select: { code: true } } } },
    },
    orderBy: { name: "asc" },
  });
  const [stats, compare] = await Promise.all([
    sellerStats(sellers, scope.productIds),
    productComparison(
      scope.selectedId
        ? scope.products.filter((p) => p.id === scope.selectedId)
        : scope.products,
    ),
  ]);

  const totals = sumSellerStats(stats, period);
  const periodLabel = period === "today" ? "Today" : "This week (Mon–Sun)";
  const tab = (p: "today" | "week", label: string) => (
    <Link
      href={withParams("/admin/performance", {
        product: scope.selectedId,
        period: p,
        focus,
      })}
      className={
        period === p
          ? "rounded-full bg-[#E7E2E3] px-3 py-1.5 text-sm font-semibold text-[var(--ink)] ring-1 ring-[#C9C2C4]"
          : "rounded-full border border-[#D4CDCF] px-3 py-1.5 text-sm font-medium text-[#5C5557] hover:border-[var(--ink)]"
      }
    >
      {label}
    </Link>
  );

  return (
    <AdminShell
      eyebrow={scope.isSuper ? "Super admin · Performance" : "Product admin · Performance"}
      title="Seller performance"
    >
      <p className="text-[15px] text-[#5C5557]">
        Daily and weekly activity per seller — tasks, prospects worked, calls,
        demos and sign-ups.
        {scope.isSuper ? " Compare every product below." : ""}
      </p>

      <ProductSelector
        basePath="/admin/performance"
        products={scope.products}
        selectedId={scope.selectedId}
        allLabel={scope.isSuper ? "All products" : "All my products"}
        extraParams={{ period }}
      />

      <div className="flex gap-2">
        {tab("today", "Daily")}
        {tab("week", "Weekly")}
      </div>

      <Section title="Overview">
        <ActivityOverview
          totals={totals}
          period={period}
          periodLabel={periodLabel}
          productId={scope.selectedId}
        />
      </Section>

      <Section title={`Per seller · ${periodLabel}`}>
        <SellerPerformanceTable
          rows={stats}
          period={period}
          focus={focus}
        />
      </Section>

      <Section title="Plan progress (today)">
        <PlanProgress rows={stats} />
      </Section>

      {scope.isSuper || scope.products.length > 1 ? (
        <Section title="Compare products">
          <ProductCompareTable rows={compare} />
        </Section>
      ) : null}
    </AdminShell>
  );
}

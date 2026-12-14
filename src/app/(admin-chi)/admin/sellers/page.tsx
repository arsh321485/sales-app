import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireManager } from "@/lib/auth";
import {
  resolveScope,
  sellerStats,
  sellerWhere,
  sumSellerStats,
  withParams,
} from "@/lib/admin-stats";
import { AdminShell } from "@/components/chi/admin-shell";
import { ActivityOverview } from "@/components/chi/activity-overview";
import { ProductSelector, Section } from "@/components/chi/admin-ui";
import { SellerManager } from "@/components/chi/seller-manager";

export const dynamic = "force-dynamic";

const VIEWS = [
  ["all", "All sellers"],
  ["checked-in", "Checked in"],
  ["not-checked-in", "Not checked in"],
  ["inactive", "Deactivated"],
] as const;

export default async function AdminSellersPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string; view?: string }>;
}) {
  const user = await requireManager();
  const sp = await searchParams;
  const scope = await resolveScope(user, sp.product);
  const view = VIEWS.some(([v]) => v === sp.view) ? sp.view! : "all";

  const sellers = await prisma.user.findMany({
    where: sellerWhere(scope, { includeInactive: true }),
    include: {
      certifications: { include: { product: { select: { code: true } } } },
    },
    orderBy: { name: "asc" },
  });
  const stats = await sellerStats(sellers, scope.productIds);
  const activeStats = stats.filter((s) => s.isActive);
  const today = sumSellerStats(activeStats, "today");

  const rows = stats.filter((s) => {
    if (view === "checked-in") return s.isActive && s.checkedInToday;
    if (view === "not-checked-in") return s.isActive && !s.checkedInToday;
    if (view === "inactive") return !s.isActive;
    return true;
  });

  return (
    <AdminShell
      eyebrow={scope.isSuper ? "Super admin · Sellers" : "Product admin · Sellers"}
      title="Seller overview"
    >
      <p className="text-[15px] text-[#5C5557]">
        Everyone selling on customerchi
        {scope.isSuper ? "" : " for your products"}: check-in, plan progress,
        activity and access.
      </p>

      <ProductSelector
        basePath="/admin/sellers"
        products={scope.products}
        selectedId={scope.selectedId}
        allLabel={scope.isSuper ? "All products" : "All my products"}
        extraParams={{ view: view === "all" ? null : view }}
      />

      <Section title="Seller activity today">
        <ActivityOverview
          totals={today}
          period="today"
          periodLabel="Today"
          productId={scope.selectedId}
        />
      </Section>

      <Section
        title={`Sellers (${rows.length})`}
        action={
          <div className="flex flex-wrap gap-2">
            {VIEWS.map(([v, label]) => (
              <Link
                key={v}
                href={withParams("/admin/sellers", {
                  product: scope.selectedId,
                  view: v === "all" ? null : v,
                })}
                className={
                  view === v
                    ? "rounded-full bg-[#E7E2E3] px-3 py-1 text-xs font-semibold text-[var(--ink)] ring-1 ring-[#C9C2C4]"
                    : "rounded-full border border-[#D4CDCF] px-3 py-1 text-xs font-medium text-[#5C5557] hover:border-[var(--ink)]"
                }
              >
                {label}
              </Link>
            ))}
          </div>
        }
      >
        <SellerManager
          rows={rows.map((s) => ({
            id: s.id,
            name: s.name,
            email: s.email,
            isActive: s.isActive,
            kyuStatus: s.kyuStatus,
            products: s.products,
            checkedInToday: s.checkedInToday,
            tasks: `${s.today.tasksDone}/${s.today.tasksTotal}`,
            prospects: s.today.prospects,
            calls: s.today.calls,
            demos: s.today.demos,
            signups: s.today.signups,
          }))}
        />
      </Section>
    </AdminShell>
  );
}

import { requireManager } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { managerProductIds, managerSellers } from "@/lib/admin-scope";
import { AdminShell } from "@/components/chi/admin-shell";
import { GoalsManager } from "@/components/chi/goals-manager";

export const dynamic = "force-dynamic";

export default async function AdminGoalsPage() {
  const user = await requireManager();
  const productIds = await managerProductIds(user);

  const [goals, products, sellers] = await Promise.all([
    prisma.sellerGoal.findMany({
      where: {
        OR: [
          { productId: null },
          ...(productIds.length ? [{ productId: { in: productIds } }] : []),
        ],
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.product.findMany({
      where: {
        isActive: true,
        ...(productIds.length ? { id: { in: productIds } } : { id: "none" }),
      },
      orderBy: { name: "asc" },
    }),
    managerSellers(productIds),
  ]);

  return (
    <AdminShell eyebrow="Admin · Goals" title="Seller goals">
      <p className="text-[15px] text-[#5C5557]">
        Set day or week targets for everyone, or for one seller. Progress on
        Today is calculated from real activity — not placeholders.
      </p>
      <GoalsManager
        initial={goals.map((g) => ({
          id: g.id,
          name: g.name,
          metric: g.metric,
          target: g.target,
          period: g.period,
          isActive: g.isActive,
          productId: g.productId,
          sellerId: g.sellerId,
        }))}
        products={products.map((p) => ({
          id: p.id,
          name: p.slug || p.name,
        }))}
        sellers={sellers.map((s) => ({ id: s.id, name: s.name }))}
      />
    </AdminShell>
  );
}

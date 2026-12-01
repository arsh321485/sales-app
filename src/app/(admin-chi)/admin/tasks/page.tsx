import { requireManager } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { localDayKey } from "@/lib/customerchi";
import { managerProductIds, managerSellers } from "@/lib/admin-scope";
import { AdminShell } from "@/components/chi/admin-shell";
import { DayTasksManager } from "@/components/chi/day-tasks-manager";

export const dynamic = "force-dynamic";

export default async function AdminTasksPage({
  searchParams,
}: {
  searchParams: Promise<{ sellerId?: string; day?: string }>;
}) {
  const user = await requireManager();
  const params = await searchParams;
  const day =
    params.day && /^\d{4}-\d{2}-\d{2}$/.test(params.day)
      ? params.day
      : localDayKey();

  const productIds = await managerProductIds(user);
  const [sellers, products, leads] = await Promise.all([
    managerSellers(productIds),
    prisma.product.findMany({
      where: {
        isActive: true,
        ...(productIds.length ? { id: { in: productIds } } : { id: "none" }),
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true },
    }),
    productIds.length
      ? prisma.lead.findMany({
          where: {
            isDeleted: false,
            status: "Open",
            productId: { in: productIds },
          },
          include: { organization: { select: { orgName: true } } },
          orderBy: { updatedAt: "desc" },
          take: 200,
        })
      : Promise.resolve([]),
  ]);

  const sellerId =
    params.sellerId && sellers.some((s) => s.id === params.sellerId)
      ? params.sellerId
      : (sellers[0]?.id ?? "");

  const tasks = sellerId
    ? await prisma.sellerDayTask.findMany({
        where: { sellerId, day, status: { not: "cancelled" } },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      })
    : [];

  return (
    <AdminShell eyebrow="Admin · Day plans" title="Today’s tasks">
      <p className="text-[15px] text-[#5C5557]">
        Assign concrete work to a seller for a day. They see it on Today with
        live progress. Optional prospect links reassign ownership to that seller.
      </p>
      <DayTasksManager
        sellers={sellers}
        products={products.map((p) => ({
          id: p.id,
          name: p.slug || p.name,
        }))}
        leads={leads.map((l) => ({
          id: l.id,
          leadCode: l.leadCode,
          orgName: l.organization.orgName,
          ownerId: l.ownerId,
          cycleStep: l.cycleStep,
        }))}
        initialSellerId={sellerId}
        initialDay={day}
        initialTasks={tasks.map((t) => ({
          id: t.id,
          title: t.title,
          step: t.step,
          metric: t.metric,
          target: t.target,
          leadId: t.leadId,
          productId: t.productId,
          status: t.status,
          notes: t.notes,
          day: t.day,
        }))}
      />
    </AdminShell>
  );
}

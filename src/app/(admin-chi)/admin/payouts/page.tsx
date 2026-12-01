import { requireManager } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { payoutProvider } from "@/lib/integrations/payouts";
import { AdminShell } from "@/components/chi/admin-shell";
import { PayoutsManager } from "@/components/chi/payouts-manager";

export const dynamic = "force-dynamic";

export default async function AdminPayoutsPage() {
  await requireManager();
  const [batches, pending] = await Promise.all([
    prisma.payoutBatch.findMany({ orderBy: { createdAt: "desc" }, take: 40 }),
    prisma.deliverable.findMany({
      where: { status: { in: ["approved", "on_hold_kyu"] } },
      include: { seller: { select: { name: true, email: true, kyuStatus: true } } },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  return (
    <AdminShell eyebrow="Admin · Payouts" title="Seller payouts">
      <p className="text-[15px] text-[#5C5557]">
        Rail: <strong>{payoutProvider()}</strong>. Approved deliverables for KYU-verified
        sellers are paid in a batch. Others move to on-hold until KYU clears.
      </p>
      <PayoutsManager
        batches={batches.map((b) => ({
          id: b.id,
          label: b.label,
          status: b.status,
          provider: b.provider,
          providerRef: b.providerRef,
          totalUsd: b.totalUsd,
          sellerCount: b.sellerCount,
          errorDetail: b.errorDetail,
          createdAt: b.createdAt.toISOString(),
          paidAt: b.paidAt?.toISOString() ?? null,
        }))}
        pending={pending.map((d) => ({
          id: d.id,
          type: d.type,
          amountUsd: d.amountUsd,
          status: d.status,
          sellerName: d.seller.name,
          kyuStatus: d.seller.kyuStatus,
        }))}
      />
    </AdminShell>
  );
}

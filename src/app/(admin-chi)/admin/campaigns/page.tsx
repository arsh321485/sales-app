import { requireManager } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AdminShell } from "@/components/chi/admin-shell";
import { CampaignsManager } from "@/components/chi/campaigns-manager";

export const dynamic = "force-dynamic";

export default async function AdminCampaignsPage() {
  await requireManager();
  const [campaigns, products] = await Promise.all([
    prisma.campaign.findMany({
      include: { product: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.product.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
  ]);

  return (
    <AdminShell eyebrow="Admin · Campaigns" title="Campaigns">
      <p className="text-[15px] text-[#5C5557]">
        Follow-up campaigns per product and step. Sellers see campaign status on Products.
      </p>
      <CampaignsManager
        initial={campaigns.map((c) => ({
          id: c.id,
          name: c.name,
          status: c.status,
          productId: c.productId,
          productName: c.product.slug || c.product.name,
        }))}
        products={products.map((p) => ({
          id: p.id,
          name: p.slug || p.name,
        }))}
      />
    </AdminShell>
  );
}

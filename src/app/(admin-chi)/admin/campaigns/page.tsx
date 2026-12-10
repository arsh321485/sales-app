import { requireManager } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { managerProductIds } from "@/lib/admin-scope";
import {
  sendyActiveCount,
  sendyCampaignsConfigured,
  sendyDefaults,
} from "@/lib/integrations/sendy";
import { AdminShell } from "@/components/chi/admin-shell";
import { CampaignsManager } from "@/components/chi/campaigns-manager";
import { isSuperAdminRole } from "@/lib/customerchi";

export const dynamic = "force-dynamic";

export default async function AdminCampaignsPage() {
  const user = await requireManager();
  const productIds = await managerProductIds(user);
  const configured = sendyCampaignsConfigured();
  const defaults = sendyDefaults();
  const sendyUrl = process.env.SENDY_URL?.replace(/\/$/, "") || null;

  const [campaigns, products] = await Promise.all([
    prisma.campaign.findMany({
      where: { productId: { in: productIds } },
      include: { product: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.product.findMany({
      where: { id: { in: productIds }, isActive: true },
      orderBy: { name: "asc" },
    }),
  ]);

  // Subscriber counts for the default list and any list used by a campaign
  const listIds = new Set<string>();
  if (defaults.listId) listIds.add(defaults.listId);
  for (const c of campaigns) {
    for (const id of (c.sendyListIds ?? "").split(",")) {
      if (id.trim()) listIds.add(id.trim());
    }
  }
  const counts: Record<string, number | null> = {};
  if (configured) {
    await Promise.all(
      [...listIds].slice(0, 8).map(async (id) => {
        counts[id] = await sendyActiveCount(id);
      }),
    );
  }

  return (
    <AdminShell
      eyebrow={`${isSuperAdminRole(user.role) ? "Super admin" : "Product admin"} · Campaigns`}
      title="Campaigns"
    >
      <p className="text-[15px] text-[#5C5557]">
        This is where Sendy lives — create email campaigns, save drafts, or send
        to your lists. You can also keep a tracking-only campaign without
        emailing.
      </p>
      <CampaignsManager
        initial={campaigns.map((c) => ({
          id: c.id,
          name: c.name,
          status: c.status,
          productId: c.productId,
          productName: c.product.slug || c.product.name,
          subject: c.subject,
          hasBody: Boolean(c.htmlBody && c.subject),
          sendStatus: c.sendStatus,
          sendError: c.sendError,
          sentAt: c.sentAt ? c.sentAt.toISOString() : null,
          sendyListIds: c.sendyListIds,
        }))}
        products={products.map((p) => ({ id: p.id, name: p.slug || p.name }))}
        sendy={{ configured, url: sendyUrl, defaults, counts }}
      />
    </AdminShell>
  );
}

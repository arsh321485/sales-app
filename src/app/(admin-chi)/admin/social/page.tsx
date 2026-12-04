import { requireManager } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { managerProductIds } from "@/lib/admin-scope";
import { bufferConfigured } from "@/lib/integrations/buffer";
import { AdminShell } from "@/components/chi/admin-shell";
import { SocialAdmin } from "@/components/chi/social-admin";

export const dynamic = "force-dynamic";

export default async function AdminSocialPage() {
  const user = await requireManager();
  const productIds = await managerProductIds(user);

  const [products, engagers, bufferPosts] = await Promise.all([
    prisma.product.findMany({
      where: {
        isActive: true,
        ...(productIds.length ? { id: { in: productIds } } : { id: "none" }),
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true, code: true, slug: true },
    }),
    prisma.socialEngager.findMany({
      where: {
        status: { in: ["new", "assigned"] },
        // Hide old Buffer metric stubs — people queue is for real engagers
        NOT: { source: "buffer" },
        ...(productIds.length ? { productId: { in: productIds } } : {}),
      },
      orderBy: [{ isDemoRequest: "desc" }, { createdAt: "desc" }],
      take: 80,
    }),
    prisma.bufferPost.findMany({
      where: productIds.length
        ? {
            OR: [
              { productId: { in: productIds } },
              { productId: null },
            ],
          }
        : { id: "none" },
      orderBy: [{ sentAt: "desc" }, { syncedAt: "desc" }],
      take: 200,
    }),
  ]);

  const productName = new Map(
    products.map((p) => [p.id, p.slug || p.name]),
  );
  const missingIds = [
    ...new Set(
      engagers
        .map((e) => e.productId)
        .filter((id) => !productName.has(id)),
    ),
  ];
  if (missingIds.length) {
    const extra = await prisma.product.findMany({
      where: { id: { in: missingIds } },
      select: { id: true, name: true, slug: true },
    });
    for (const p of extra) productName.set(p.id, p.slug || p.name);
  }

  return (
    <AdminShell eyebrow="Admin · Social" title="Social & Buffer">
      <p className="text-[15px] text-[#5C5557]">
        See every Buffer post with comments, likes, and stats. Add engagers so
        sellers can Add to Work.
      </p>
      <SocialAdmin
        bufferConfigured={bufferConfigured()}
        products={products.map((p) => ({
          id: p.id,
          name: p.slug || p.name,
          code: p.code,
        }))}
        bufferPosts={bufferPosts.map((p) => ({
          id: p.id,
          platform: p.platform,
          channelName: p.channelName,
          productCode: p.productCode,
          text: p.text,
          externalLink: p.externalLink,
          sentAt: p.sentAt?.toISOString() ?? null,
          comments: p.comments,
          reactions: p.reactions,
          impressions: p.impressions,
          reach: p.reach,
          clicks: p.clicks,
          shares: p.shares,
          reposts: p.reposts,
          accountLabel: p.accountLabel,
        }))}
        engagers={engagers.map((e) => ({
          id: e.id,
          platform: e.platform,
          authorName: e.authorName,
          authorHandle: e.authorHandle,
          commentText: e.commentText,
          isDemoRequest: e.isDemoRequest,
          status: e.status,
          source: e.source,
          productName: productName.get(e.productId) || "Product",
        }))}
      />
    </AdminShell>
  );
}

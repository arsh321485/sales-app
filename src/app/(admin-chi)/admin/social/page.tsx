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

  const [products, engagers] = await Promise.all([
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
        ...(productIds.length ? { productId: { in: productIds } } : {}),
      },
      orderBy: [{ isDemoRequest: "desc" }, { createdAt: "desc" }],
      take: 80,
    }),
  ]);

  const productName = new Map(
    products.map((p) => [p.id, p.slug || p.name]),
  );
  // Include names for engagers whose product is still in DB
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
        Buffer for brand channels and post activity. Add engagers so sellers see
        them on Social and can Add to Work.
      </p>
      <SocialAdmin
        bufferConfigured={bufferConfigured()}
        products={products.map((p) => ({
          id: p.id,
          name: p.slug || p.name,
          code: p.code,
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

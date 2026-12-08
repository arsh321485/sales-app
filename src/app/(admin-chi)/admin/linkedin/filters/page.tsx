import { prisma } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/auth";
import { AdminShell } from "@/components/chi/admin-shell";
import { LinkedInFiltersManager } from "@/components/chi/linkedin-filters";

export const dynamic = "force-dynamic";

export default async function LinkedInFiltersPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string }>;
}) {
  await requireSuperAdmin();
  const sp = await searchParams;
  const products = await prisma.product.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, code: true, name: true, slug: true },
  });
  const selected =
    products.find((p) => p.id === sp.product)?.id ?? products[0]?.id ?? "";

  const filters = await prisma.productResearchFilter.findMany({
    orderBy: [{ kind: "asc" }, { value: "asc" }],
  });

  return (
    <AdminShell eyebrow="Super admin · LinkedIn" title="Research filters">
      <p className="text-[15px] text-[#5C5557]">
        Target titles, industries, locations and exclusions used when scoring
        research intake with GPT.
      </p>
      <LinkedInFiltersManager
        products={products.map((p) => ({
          id: p.id,
          code: p.code,
          name: p.slug || p.name,
        }))}
        initial={filters}
        selectedProductId={selected}
      />
    </AdminShell>
  );
}

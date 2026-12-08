import { prisma } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/auth";
import { AdminShell } from "@/components/chi/admin-shell";
import { LinkedInResearchPanel } from "@/components/chi/linkedin-research";

export const dynamic = "force-dynamic";

export default async function LinkedInResearchPage() {
  await requireSuperAdmin();
  const products = await prisma.product.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, code: true, name: true, slug: true },
  });

  return (
    <AdminShell eyebrow="Super admin · LinkedIn" title="Research">
      <p className="text-[15px] text-[#5C5557]">
        Import or paste people, score them with GPT against product filters,
        then approve into the connection tracker. You send LinkedIn requests
        yourself — the app only tracks status.
      </p>
      <LinkedInResearchPanel
        products={products.map((p) => ({
          id: p.id,
          code: p.code,
          name: p.slug || p.name,
        }))}
      />
    </AdminShell>
  );
}

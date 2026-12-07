import { prisma } from "@/lib/db";
import { requireManager } from "@/lib/auth";
import { resolveScope } from "@/lib/admin-stats";
import { AdminShell } from "@/components/chi/admin-shell";
import { OutreachImportPanel } from "@/components/outreach-import";

export const dynamic = "force-dynamic";

export default async function AdminImportPage() {
  const user = await requireManager();
  const scope = await resolveScope(user, null);
  const products = await prisma.product.findMany({
    where: { id: { in: scope.allIds.length ? scope.allIds : ["none"] }, isActive: true },
    orderBy: { name: "asc" },
  });

  return (
    <AdminShell
      eyebrow={scope.isSuper ? "Super admin · Import" : "Product admin · Import"}
      title="Import prospects"
    >
      <p className="text-[15px] text-[#5C5557]">
        Upload a weekly prospect batch (.xlsx / .csv). Map columns, preview, then
        import — University_Name maps to University Name / Company; university
        sheets default to GRCMentor with auto Lead IDs.
      </p>
      <OutreachImportPanel
        products={products.map((p) => ({
          id: p.id,
          name: p.name,
          code: p.code,
        }))}
      />
    </AdminShell>
  );
}

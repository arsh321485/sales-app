import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { OutreachImportPanel } from "@/components/outreach-import";

export const dynamic = "force-dynamic";

export default async function ImportPage() {
  await requireUser();
  const products = await prisma.product.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
  });

  return (
    <div>
      <PageHeader
        title="Outreach Import"
        description="Bulk-import outreach, university, or contact sheets (.xlsx / .csv). University_Name maps to University Name / Company; university sheets default to GRCMentor with auto Lead IDs (GM…)."
      />
      <OutreachImportPanel
        products={products.map((p) => ({
          id: p.id,
          name: p.name,
          code: p.code,
        }))}
      />
    </div>
  );
}

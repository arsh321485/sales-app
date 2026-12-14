import { prisma } from "@/lib/db";
import { requireManager } from "@/lib/auth";
import { resolveScope } from "@/lib/admin-stats";
import {
  QUALIFICATION_FORM_EMBED_URL,
  QUALIFICATION_FORM_URL,
} from "@/lib/qualification-form";
import { AdminShell } from "@/components/chi/admin-shell";
import { Section } from "@/components/chi/admin-ui";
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
        import — columns like School, University, Company, Hospital map to
        Prospect (university / company / organisation / hospital). University
        sheets default to GRCMentor with auto Lead IDs.
      </p>

      <Section
        title="Qualification form"
        action={
          <a
            href={QUALIFICATION_FORM_URL}
            target="_blank"
            rel="noreferrer"
            className="text-sm font-semibold text-[var(--blue)]"
          >
            Open in new tab
          </a>
        }
      >
        <p className="mb-3 text-sm text-[#5C5557]">
          Use this Google form to qualify prospects. It is also linked from the
          public{" "}
          <a href="/partnership" className="font-semibold text-[var(--blue)]">
            Partnership / Request a quote
          </a>{" "}
          page for every product.
        </p>
        <div className="overflow-hidden rounded-[3px] border border-[#F0E8EA]">
          <iframe
            title="Qualification form"
            src={QUALIFICATION_FORM_EMBED_URL}
            className="h-[min(70vh,720px)] w-full bg-white"
          />
        </div>
      </Section>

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

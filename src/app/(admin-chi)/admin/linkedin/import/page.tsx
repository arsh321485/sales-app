import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/auth";
import { AdminShell } from "@/components/chi/admin-shell";
import { EmptyNote, Section } from "@/components/chi/admin-ui";

export const dynamic = "force-dynamic";

const TEMPLATE =
  "name,designation,company,industry,country,city,linkedinUrl,email,phone,notes\n";

export default async function LinkedInImportPage() {
  await requireSuperAdmin();
  const batches = await prisma.linkedInResearchBatch.findMany({
    include: { product: { select: { code: true, name: true, slug: true } } },
    orderBy: { createdAt: "desc" },
    take: 30,
  });

  return (
    <AdminShell eyebrow="Super admin · LinkedIn" title="CSV import">
      <p className="text-[15px] text-[#5C5557]">
        Download the template, fill people rows (LinkedIn profile URLs
        required), then score and approve on Research. History of scoring
        batches is below.
      </p>

      <Section title="Template">
        <p className="text-sm text-[#5C5557]">
          Columns: name, designation, company, industry, country, city,
          linkedinUrl, email, phone, notes.
        </p>
        <div className="mt-3 flex flex-wrap gap-3">
          <a
            href={`data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`}
            download="linkedin-research-template.csv"
            className="lp-btn lp-btn-amber !min-h-10 !px-4 text-sm"
          >
            Download CSV template
          </a>
          <Link
            href="/admin/linkedin/research"
            className="lp-btn lp-btn-ghost !min-h-10 !px-4 text-sm"
          >
            Go to Research →
          </Link>
        </div>
      </Section>

      <Section title="Recent research batches">
        {batches.length === 0 ? (
          <EmptyNote>No research batches yet.</EmptyNote>
        ) : (
          <ul className="space-y-2 text-sm">
            {batches.map((b) => (
              <li
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[3px] border border-[#F0E8EA] px-3 py-2"
              >
                <span>
                  <strong>{b.product.code}</strong> · {b.status} · input{" "}
                  {b.inputCount}, scored {b.scoredCount}, approved{" "}
                  {b.approvedCount}
                  {b.errorDetail ? (
                    <span className="text-[var(--red-flag)]">
                      {" "}
                      · {b.errorDetail.slice(0, 80)}
                    </span>
                  ) : null}
                </span>
                <span className="text-xs text-[#7A7275]">
                  {b.createdAt.toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </AdminShell>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/auth";
import { AdminShell } from "@/components/chi/admin-shell";
import { LinkedInLeadDetail } from "@/components/chi/linkedin-lead-detail";

export const dynamic = "force-dynamic";

export default async function LinkedInLeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireSuperAdmin();
  const { id } = await params;

  const lead = await prisma.linkedInLead.findUnique({
    where: { id },
    include: {
      product: { select: { code: true, name: true, slug: true } },
      assignedTo: { select: { id: true, name: true } },
      researchedBy: { select: { name: true } },
      history: { orderBy: { createdAt: "desc" }, take: 50 },
    },
  });
  if (!lead || lead.isDeleted) notFound();

  const changerIds = [
    ...new Set(lead.history.map((h) => h.changedById).filter(Boolean)),
  ] as string[];
  const changers = changerIds.length
    ? await prisma.user.findMany({
        where: { id: { in: changerIds } },
        select: { id: true, name: true },
      })
    : [];
  const nameById = Object.fromEntries(changers.map((c) => [c.id, c.name]));

  const assignees = await prisma.user.findMany({
    where: {
      isActive: true,
      role: { in: ["Seller", "SalesMember", "ProductAdmin", "SalesManager", "SuperAdmin"] },
    },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
    take: 200,
  });

  return (
    <AdminShell eyebrow="Super admin · LinkedIn" title={lead.name}>
      <p className="text-sm">
        <Link href="/admin/linkedin/leads" className="font-semibold text-[var(--blue)]">
          ← All leads
        </Link>
      </p>
      <LinkedInLeadDetail
        lead={{
          id: lead.id,
          name: lead.name,
          designation: lead.designation,
          normalizedTitle: lead.normalizedTitle,
          company: lead.company,
          industry: lead.industry,
          country: lead.country,
          city: lead.city,
          linkedinUrl: lead.linkedinUrl,
          email: lead.email,
          phone: lead.phone,
          notes: lead.notes,
          connectionStatus: lead.connectionStatus,
          relevanceScore: lead.relevanceScore,
          relevanceReason: lead.relevanceReason,
          productCode: lead.product.code,
          productName: lead.product.slug || lead.product.name,
          assignedToId: lead.assignedToId,
          assignedToName: lead.assignedTo?.name ?? null,
          researchedByName: lead.researchedBy?.name ?? null,
          requestSentAt: lead.requestSentAt?.toISOString() ?? null,
          approvedAt: lead.approvedAt?.toISOString() ?? null,
          history: lead.history.map((h) => ({
            id: h.id,
            fromStatus: h.fromStatus,
            toStatus: h.toStatus,
            note: h.note,
            createdAt: h.createdAt.toISOString(),
            changedByName: h.changedById
              ? nameById[h.changedById] ?? null
              : null,
          })),
        }}
        assignees={assignees}
      />
    </AdminShell>
  );
}

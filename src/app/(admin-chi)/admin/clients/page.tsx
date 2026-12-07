import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireManager } from "@/lib/auth";
import { clientWhere, resolveScope, withParams } from "@/lib/admin-stats";
import { AdminShell } from "@/components/chi/admin-shell";
import {
  EmptyNote,
  ProductSelector,
  Section,
} from "@/components/chi/admin-ui";
import { ClientsTable, NewClientForm } from "@/components/clients-panel";

export const dynamic = "force-dynamic";

export default async function AdminClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string }>;
}) {
  const user = await requireManager();
  const sp = await searchParams;
  const scope = await resolveScope(user, sp.product);

  const [clients, organizations, owners] = await Promise.all([
    prisma.client.findMany({
      where: clientWhere(scope),
      include: { organization: true, product: true },
      orderBy: { updatedAt: "desc" },
      take: 300,
    }),
    prisma.organization.findMany({
      where: { isDeleted: false },
      select: { id: true, orgName: true },
      orderBy: { orgName: "asc" },
      take: 500,
    }),
    prisma.user.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
    }),
  ]);
  const ownerMap = Object.fromEntries(owners.map((o) => [o.id, o.name]));

  return (
    <AdminShell
      eyebrow={scope.isSuper ? "Super admin · Clients" : "Product admin · Clients"}
      title="Clients"
    >
      <p className="text-[15px] text-[#5C5557]">
        Won and retained accounts — engagement status, follow-ups and contract
        value.
      </p>

      <ProductSelector
        basePath="/admin/clients"
        products={scope.products}
        selectedId={scope.selectedId}
        allLabel={scope.isSuper ? "All products" : "All my products"}
      />

      <Section
        title={`Client list (${clients.length})`}
        action={
          <Link
            href={withParams("/admin/import", {})}
            className="text-sm font-semibold text-[var(--blue)] hover:underline"
          >
            Import from Excel →
          </Link>
        }
      >
        {clients.length === 0 ? (
          <EmptyNote>
            No clients yet. They appear when a seller closes the proposal step,
            or add one below.
          </EmptyNote>
        ) : (
          <ClientsTable
            rows={clients.map((c) => ({
              id: c.id,
              status: c.status,
              engagementStage: c.engagementStage,
              contacted: c.contacted,
              lastContactedAt: c.lastContactedAt?.toISOString() ?? null,
              nextFollowUpAt: c.nextFollowUpAt?.toISOString() ?? null,
              contractValue: c.contractValue,
              currency: c.currency,
              orgName: c.organization.orgName,
              organizationId: c.organizationId,
              productName: c.product?.name ?? null,
              productId: c.productId,
              ownerName: c.ownerId ? ownerMap[c.ownerId] ?? null : null,
            }))}
          />
        )}
      </Section>

      <Section title="Add existing client">
        <NewClientForm
          products={scope.products.map((p) => ({ id: p.id, name: p.label }))}
          organizations={organizations}
          defaultProductId={scope.selectedId ?? undefined}
        />
      </Section>
    </AdminShell>
  );
}

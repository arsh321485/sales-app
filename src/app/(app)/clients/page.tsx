import Link from "next/link";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { requireUser, isManagerRole } from "@/lib/auth";
import { canViewAllLeads } from "@/lib/constants";
import { PageHeader, Panel } from "@/components/ui";
import { ProductTabs } from "@/components/product-tabs";
import { ClientsTable, NewClientForm } from "@/components/clients-panel";

export const dynamic = "force-dynamic";

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string }>;
}) {
  const user = await requireUser();
  const manager = isManagerRole(user.role);
  const sp = await searchParams;
  const productFilter = sp.product;

  const [products, organizations, owners] = await Promise.all([
    prisma.product.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
    prisma.organization.findMany({
      where: { isDeleted: false },
      select: { id: true, orgName: true },
      orderBy: { orgName: "asc" },
      take: 500,
    }),
    manager
      ? prisma.user.findMany({
          where: { isActive: true },
          select: { id: true, name: true },
        })
      : Promise.resolve([{ id: user.id, name: user.name }]),
  ]);

  const ownerMap = Object.fromEntries(owners.map((o) => [o.id, o.name]));

  const clients = await prisma.client.findMany({
    where: {
      isDeleted: false,
      ...(productFilter ? { productId: productFilter } : {}),
      ...(canViewAllLeads(user.role) ? {} : { ownerId: user.id }),
    },
    include: { organization: true, product: true },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <div>
      <PageHeader
        title="Existing clients"
        description="Engagement status, contact history, follow-ups, and next steps for won / retained accounts."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/import"
              className="rounded-md bg-[var(--accent)] px-3 py-2 text-sm font-medium text-white"
            >
              Import from Excel
            </Link>
            <Link
              href="/closure"
              className="text-sm text-[var(--muted)] hover:text-[var(--ink)]"
            >
              From Won deals →
            </Link>
          </div>
        }
      />

      <Suspense fallback={null}>
        <ProductTabs
          products={products.map((p) => ({ id: p.id, name: p.name, code: p.code }))}
          activeId={productFilter ?? null}
          allLabel="All products"
        />
      </Suspense>

      <Panel title="Client list" className="mb-6">
        {clients.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">
            No clients yet. Add one below, or promote a Won lead from Closure / lead
            workspace.
          </p>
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
      </Panel>

      <Panel title="Add existing client">
        <NewClientForm
          products={products.map((p) => ({ id: p.id, name: p.name }))}
          organizations={organizations}
          defaultProductId={productFilter}
        />
      </Panel>
    </div>
  );
}

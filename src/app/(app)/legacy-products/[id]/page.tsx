import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser, isManagerRole, isMongoObjectId } from "@/lib/auth";
import { leadScopeWhere } from "@/lib/scope";
import { Badge, PageHeader, Panel, StatCard } from "@/components/ui";
import { ProductTabs } from "@/components/product-tabs";
import {
  DeleteTargetButton,
  ProductTargetForm,
} from "@/components/product-target-form";

export const dynamic = "force-dynamic";

const STAGES = [
  "New",
  "Qualified",
  "Engaged",
  "Opportunity",
  "Negotiation",
  "Won",
  "Lost",
  "OnHold",
];

export default async function ProductWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const manager = isManagerRole(user.role);
  const { id } = await params;
  if (!isMongoObjectId(id)) notFound();

  const year = new Date().getFullYear();
  const scope = leadScopeWhere(user);

  const [product, products] = await Promise.all([
    prisma.product.findFirst({ where: { id, isActive: true } }),
    prisma.product.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
  ]);
  if (!product) notFound();

  const [
    stageGroups,
    recentLeads,
    orgRows,
    targets,
    wonYtd,
    clients,
  ] = await Promise.all([
    prisma.lead.groupBy({
      by: ["salesStage"],
      where: { isDeleted: false, productId: id, ...scope },
      _count: { _all: true },
    }),
    prisma.lead.findMany({
      where: { isDeleted: false, productId: id, ...scope },
      include: { organization: true, contact: true, owner: true },
      orderBy: { updatedAt: "desc" },
      take: 25,
    }),
    prisma.lead.findMany({
      where: { isDeleted: false, productId: id, ...scope },
      select: {
        organizationId: true,
        organization: { select: { id: true, orgName: true, industry: true, city: true } },
        salesStage: true,
      },
      distinct: ["organizationId"],
      take: 40,
    }),
    prisma.revenueTarget.findMany({
      where: { productId: id, year, scopeType: "product" },
      orderBy: { createdAt: "desc" },
    }),
    prisma.lead.aggregate({
      where: {
        isDeleted: false,
        productId: id,
        salesStage: "Won",
        closedAt: { gte: new Date(`${year}-01-01`) },
        ...scope,
      },
      _sum: { wonValue: true },
      _count: { _all: true },
    }),
    prisma.client.findMany({
      where: {
        isDeleted: false,
        productId: id,
        ...(manager ? {} : { ownerId: user.id }),
      },
      include: { organization: true },
      take: 15,
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  const stageMap = Object.fromEntries(
    stageGroups.map((g) => [g.salesStage, g._count._all]),
  );
  const totalLeads = stageGroups.reduce((n, g) => n + g._count._all, 0);
  const openPipeline = totalLeads - (stageMap.Won ?? 0) - (stageMap.Lost ?? 0);
  const wonValue = wonYtd._sum.wonValue ?? 0;
  const primaryTarget = targets[0]?.amount ?? null;
  const progress =
    primaryTarget && primaryTarget > 0
      ? Math.min(100, Math.round((wonValue / primaryTarget) * 100))
      : null;

  return (
    <div>
      <PageHeader
        title={product.name}
        description={`Product workspace — leads, prospects, targets, and clients for ${product.code}.`}
        actions={
          <Link
            href={`/leads/new?product=${product.id}`}
            className="rounded-md bg-[var(--accent)] px-3 py-2 text-sm font-medium text-white"
          >
            New outreach
          </Link>
        }
      />

      <ProductTabs
        products={products.map((p) => ({ id: p.id, name: p.name, code: p.code }))}
        basePath="/products"
        activeId={product.id}
        allHref="/products"
        allLabel="All products"
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total leads" value={totalLeads} />
        <StatCard label="Open pipeline" value={openPipeline} />
        <StatCard label={`Won deals ${year}`} value={wonYtd._count._all} />
        <StatCard
          label={`Won value ${year}`}
          value={wonValue ? `₹${wonValue.toLocaleString("en-IN")}` : "—"}
          hint={
            progress != null
              ? `${progress}% of ₹${primaryTarget!.toLocaleString("en-IN")} target`
              : undefined
          }
        />
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <Panel title="Pipeline by stage">
          <ul className="space-y-1.5 text-sm">
            {STAGES.map((s) => (
              <li key={s} className="flex justify-between">
                <span>{s}</span>
                <Badge tone={s === "Won" ? "ok" : s === "Lost" ? "danger" : "neutral"}>
                  {stageMap[s] ?? 0}
                </Badge>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title={`${year} sales targets`}>
          {targets.length === 0 ? (
            <p className="mb-3 text-sm text-[var(--muted)]">No targets for this product yet.</p>
          ) : (
            <ul className="mb-4 space-y-2 text-sm">
              {targets.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2">
                  <span>
                    {t.periodType}
                    {t.quarter ? ` Q${t.quarter}` : ""}
                    {t.month ? ` M${t.month}` : ""}
                  </span>
                  <span className="flex items-center gap-2 font-medium">
                    {t.currency} {t.amount.toLocaleString("en-IN")}
                    {manager ? <DeleteTargetButton id={t.id} /> : null}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {manager ? <ProductTargetForm productId={product.id} year={year} /> : null}
        </Panel>
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <Panel
          title="Organizations & prospects"
          action={
            <Link href={`/leads?product=${product.id}`} className="text-sm text-[var(--accent)]">
              View leads →
            </Link>
          }
        >
          {orgRows.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">No organizations for this product yet.</p>
          ) : (
            <ul className="divide-y divide-[var(--border)] text-sm">
              {orgRows.map((row) => (
                <li key={row.organizationId} className="flex justify-between gap-2 py-2">
                  <div>
                    <Link
                      href={`/research/${row.organization.id}`}
                      className="font-medium text-[var(--ink)] hover:text-[var(--accent)]"
                    >
                      {row.organization.orgName}
                    </Link>
                    <p className="text-xs text-[var(--muted)]">
                      {[row.organization.industry, row.organization.city]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </p>
                  </div>
                  <Badge tone="neutral">{row.salesStage}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Existing clients"
          action={
            <Link href={`/clients?product=${product.id}`} className="text-sm text-[var(--accent)]">
              All clients →
            </Link>
          }
        >
          {clients.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">No clients tagged to this product.</p>
          ) : (
            <ul className="divide-y divide-[var(--border)] text-sm">
              {clients.map((c) => (
                <li key={c.id} className="flex justify-between gap-2 py-2">
                  <Link
                    href={`/clients/${c.id}`}
                    className="font-medium hover:text-[var(--accent)]"
                  >
                    {c.organization.orgName}
                  </Link>
                  <Badge tone={c.status === "Active" ? "ok" : "warn"}>{c.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Recent leads">
        {recentLeads.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">No leads yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-[11px] uppercase tracking-wider text-[var(--muted)]">
                <tr>
                  <th className="pb-2 pr-3">ID</th>
                  <th className="pb-2 pr-3">Company</th>
                  <th className="pb-2 pr-3">Stage</th>
                  <th className="pb-2 pr-3">Owner</th>
                  <th className="pb-2">Next</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {recentLeads.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2 pr-3">
                      <Link href={`/leads/${l.id}`} className="text-[var(--accent)]">
                        {l.leadCode}
                      </Link>
                    </td>
                    <td className="py-2 pr-3">{l.organization.orgName}</td>
                    <td className="py-2 pr-3">{l.salesStage}</td>
                    <td className="py-2 pr-3">{l.owner?.name ?? "—"}</td>
                    <td className="py-2 text-[var(--muted)]">{l.nextAction ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}

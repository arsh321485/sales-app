import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser, isMongoObjectId } from "@/lib/auth";
import { canViewAllLeads } from "@/lib/constants";
import { Badge, PageHeader, Panel } from "@/components/ui";
import { ClientDetailForm } from "@/components/clients-panel";

export const dynamic = "force-dynamic";

export default async function ClientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  if (!isMongoObjectId(id)) notFound();

  const client = await prisma.client.findFirst({
    where: { id, isDeleted: false },
    include: { organization: true, product: true },
  });
  if (!client) notFound();
  if (!canViewAllLeads(user.role) && client.ownerId !== user.id) notFound();

  const [products, leads, activities, meetings, demos, followUps, requests] =
    await Promise.all([
      prisma.product.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
      prisma.lead.findMany({
        where: {
          isDeleted: false,
          organizationId: client.organizationId,
          ...(client.productId ? { productId: client.productId } : {}),
        },
        include: { product: true, owner: true },
        orderBy: { updatedAt: "desc" },
        take: 20,
      }),
      prisma.activity.findMany({
        where: {
          lead: {
            organizationId: client.organizationId,
            isDeleted: false,
            ...(client.productId ? { productId: client.productId } : {}),
          },
        },
        include: { user: true, lead: { select: { leadCode: true } } },
        orderBy: { occurredAt: "desc" },
        take: 40,
      }),
      prisma.meeting.findMany({
        where: {
          lead: {
            organizationId: client.organizationId,
            isDeleted: false,
          },
        },
        include: { lead: { select: { leadCode: true } } },
        orderBy: { scheduledAt: "desc" },
        take: 15,
      }),
      prisma.demo.findMany({
        where: {
          lead: {
            organizationId: client.organizationId,
            isDeleted: false,
          },
        },
        include: { lead: { select: { leadCode: true } } },
        orderBy: { scheduledAt: "desc" },
        take: 15,
      }),
      prisma.followUp.findMany({
        where: {
          lead: {
            organizationId: client.organizationId,
            isDeleted: false,
          },
        },
        include: { lead: { select: { leadCode: true } } },
        orderBy: { dueAt: "desc" },
        take: 15,
      }),
      prisma.clientRequest.findMany({
        where: {
          lead: {
            organizationId: client.organizationId,
            isDeleted: false,
          },
        },
        include: { lead: { select: { leadCode: true } } },
        orderBy: { createdAt: "desc" },
        take: 15,
      }),
    ]);

  const owner = client.ownerId
    ? await prisma.user.findUnique({ where: { id: client.ownerId } })
    : null;

  return (
    <div>
      <PageHeader
        title={client.organization.orgName}
        description="Existing client engagement timeline"
        actions={
          <div className="flex gap-3 text-sm">
            <Link
              href={`/research/${client.organizationId}`}
              className="text-[var(--accent)]"
            >
              Organization profile
            </Link>
            <Link href="/clients" className="text-[var(--muted)]">
              ← Clients
            </Link>
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <Badge tone={client.status === "Active" ? "ok" : "warn"}>{client.status}</Badge>
        {client.engagementStage ? (
          <Badge tone="info">{client.engagementStage}</Badge>
        ) : null}
        <Badge tone={client.contacted ? "ok" : "neutral"}>
          {client.contacted ? "Contacted" : "Not contacted"}
        </Badge>
        {client.product ? <Badge tone="accent">{client.product.name}</Badge> : null}
        {owner ? <Badge tone="neutral">Owner: {owner.name}</Badge> : null}
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <Panel title="Client status">
          <ClientDetailForm
            client={{
              id: client.id,
              status: client.status,
              engagementStage: client.engagementStage,
              contacted: client.contacted,
              lastContactedAt: client.lastContactedAt?.toISOString() ?? null,
              nextFollowUpAt: client.nextFollowUpAt?.toISOString() ?? null,
              contractValue: client.contractValue,
              currency: client.currency,
              notes: client.notes,
              productId: client.productId,
            }}
            products={products.map((p) => ({ id: p.id, name: p.name }))}
          />
        </Panel>

        <Panel title="Related pipeline leads">
          {leads.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">No linked leads.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {leads.map((l) => (
                <li key={l.id} className="flex justify-between gap-2">
                  <Link href={`/leads/${l.id}`} className="text-[var(--accent)]">
                    {l.leadCode}
                  </Link>
                  <span>
                    {l.salesStage}
                    {l.product ? ` · ${l.product.name}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Chronological interactions" className="mb-6">
        {activities.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">No activities recorded yet.</p>
        ) : (
          <ol className="space-y-3 border-l border-[var(--border)] pl-4">
            {activities.map((a) => (
              <li key={a.id} className="relative text-sm">
                <span className="absolute -left-[1.15rem] top-1.5 h-2 w-2 rounded-full bg-[var(--accent)]" />
                <p className="font-medium">
                  {a.title}{" "}
                  <span className="font-normal text-[var(--muted)]">
                    · {a.activityType} · {a.lead.leadCode}
                  </span>
                </p>
                <p className="text-xs text-[var(--muted)]">
                  {a.occurredAt.toLocaleString("en-GB")}
                  {a.user ? ` · ${a.user.name}` : ""}
                </p>
                {a.detail ? <p className="mt-0.5 text-[var(--muted)]">{a.detail}</p> : null}
              </li>
            ))}
          </ol>
        )}
      </Panel>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Meetings">
          <ul className="space-y-2 text-sm">
            {meetings.map((m) => (
              <li key={m.id}>
                <span className="font-medium">{m.status}</span>
                <span className="text-[var(--muted)]">
                  {" "}
                  · {m.lead.leadCode} ·{" "}
                  {m.scheduledAt?.toLocaleDateString("en-GB") ?? "unscheduled"}
                </span>
                {m.outcome ? <p className="text-xs">{m.outcome}</p> : null}
              </li>
            ))}
            {meetings.length === 0 ? (
              <li className="text-[var(--muted)]">None</li>
            ) : null}
          </ul>
        </Panel>
        <Panel title="Demos">
          <ul className="space-y-2 text-sm">
            {demos.map((d) => (
              <li key={d.id}>
                <span className="font-medium">{d.status}</span>
                <span className="text-[var(--muted)]">
                  {" "}
                  · {d.lead.leadCode} ·{" "}
                  {d.scheduledAt?.toLocaleDateString("en-GB") ?? "unscheduled"}
                </span>
              </li>
            ))}
            {demos.length === 0 ? (
              <li className="text-[var(--muted)]">None</li>
            ) : null}
          </ul>
        </Panel>
        <Panel title="Follow-ups & document sends">
          <ul className="mb-3 space-y-2 text-sm">
            {followUps.map((f) => (
              <li key={f.id}>
                FU#{f.followUpNumber} · {f.status} · {f.lead.leadCode}
                {f.dueAt ? ` · due ${f.dueAt.toLocaleDateString("en-GB")}` : ""}
              </li>
            ))}
            {followUps.length === 0 ? (
              <li className="text-[var(--muted)]">No follow-ups</li>
            ) : null}
          </ul>
          <ul className="space-y-2 text-sm">
            {requests.map((r) => (
              <li key={r.id}>
                {r.requestType}: {r.title} · {r.status}
                {r.sentAt ? ` · sent ${r.sentAt.toLocaleDateString("en-GB")}` : ""}
              </li>
            ))}
            {requests.length === 0 ? (
              <li className="text-[var(--muted)]">No client requests</li>
            ) : null}
          </ul>
        </Panel>
      </div>
    </div>
  );
}

import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/auth";
import { overdueCutoff, statusLabel, OVERDUE_DAYS } from "@/lib/linkedin";
import { AdminShell } from "@/components/chi/admin-shell";
import { EmptyNote, Pill, Section, StatLink } from "@/components/chi/admin-ui";
import { LinkedInStatusPill } from "@/components/chi/linkedin-status";

export const dynamic = "force-dynamic";

export default async function LinkedInDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string }>;
}) {
  await requireSuperAdmin();
  const sp = await searchParams;
  const productId =
    sp.product && (await prisma.product.findUnique({ where: { id: sp.product } }))
      ? sp.product
      : undefined;

  const base = { isDeleted: false, ...(productId ? { productId } : {}) };
  const cutoff = overdueCutoff();

  const [
    total,
    notContacted,
    requestSent,
    pending,
    approved,
    withdrawn,
    rejected,
    overdue,
    recentApproved,
    products,
  ] = await Promise.all([
    prisma.linkedInLead.count({ where: base }),
    prisma.linkedInLead.count({ where: { ...base, connectionStatus: "not_contacted" } }),
    prisma.linkedInLead.count({ where: { ...base, connectionStatus: "request_sent" } }),
    prisma.linkedInLead.count({ where: { ...base, connectionStatus: "pending" } }),
    prisma.linkedInLead.count({ where: { ...base, connectionStatus: "approved" } }),
    prisma.linkedInLead.count({ where: { ...base, connectionStatus: "withdrawn" } }),
    prisma.linkedInLead.count({ where: { ...base, connectionStatus: "rejected" } }),
    prisma.linkedInLead.findMany({
      where: {
        ...base,
        connectionStatus: { in: ["request_sent", "pending"] },
        OR: [
          { requestSentAt: { lte: cutoff } },
          { AND: [{ requestSentAt: null }, { updatedAt: { lte: cutoff } }] },
        ],
      },
      include: {
        product: { select: { code: true } },
        assignedTo: { select: { name: true } },
      },
      orderBy: { requestSentAt: "asc" },
      take: 20,
    }),
    prisma.linkedInLead.findMany({
      where: { ...base, connectionStatus: "approved" },
      include: {
        product: { select: { code: true } },
        assignedTo: { select: { name: true } },
      },
      orderBy: { approvedAt: "desc" },
      take: 12,
    }),
    prisma.product.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, code: true, name: true, slug: true },
    }),
  ]);

  const sent = requestSent + pending + approved + withdrawn + rejected;
  const approvalRate = sent > 0 ? Math.round((approved / sent) * 100) : 0;

  const byProduct = await Promise.all(
    products.map(async (p) => {
      const counts = await prisma.linkedInLead.groupBy({
        by: ["connectionStatus"],
        where: { isDeleted: false, productId: p.id },
        _count: { _all: true },
      });
      const map = Object.fromEntries(
        counts.map((c) => [c.connectionStatus, c._count._all]),
      );
      const t = counts.reduce((a, c) => a + c._count._all, 0);
      return { ...p, total: t, map };
    }),
  );

  return (
    <AdminShell eyebrow="Super admin · LinkedIn" title="Connection tracker">
      <p className="text-[15px] text-[#5C5557]">
        Research people, score them with GPT, then track LinkedIn connection
        requests manually. LinkedIn actions stay in your own account — this
        panel only stores status.
      </p>

      <div className="flex flex-wrap gap-2">
        <Link
          href="/admin/linkedin/research"
          className="lp-btn lp-btn-amber !min-h-10 !px-4 text-sm"
        >
          Research people
        </Link>
        <Link
          href="/admin/linkedin/leads"
          className="lp-btn lp-btn-ghost !min-h-10 !px-4 text-sm"
        >
          All leads
        </Link>
        <Link
          href="/admin/linkedin/filters"
          className="lp-btn lp-btn-ghost !min-h-10 !px-4 text-sm"
        >
          Filters
        </Link>
      </div>

      {products.length > 1 ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-[#5C5557]">Product</span>
          <Link
            href="/admin/linkedin"
            className={
              !productId
                ? "rounded-full bg-[#E7E2E3] px-3 py-1.5 text-sm font-semibold text-[var(--ink)] ring-1 ring-[#C9C2C4]"
                : "rounded-full border border-[#D4CDCF] px-3 py-1.5 text-sm"
            }
          >
            All
          </Link>
          {products.map((p) => (
            <Link
              key={p.id}
              href={`/admin/linkedin?product=${p.id}`}
              className={
                productId === p.id
                  ? "rounded-full bg-[#E7E2E3] px-3 py-1.5 text-sm font-semibold text-[var(--ink)] ring-1 ring-[#C9C2C4]"
                  : "rounded-full border border-[#D4CDCF] px-3 py-1.5 text-sm"
              }
            >
              {p.code}
            </Link>
          ))}
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatLink
          label="Total leads"
          value={total}
          href={`/admin/linkedin/leads${productId ? `?product=${productId}` : ""}`}
          hint="All people tracked"
        />
        <StatLink
          label="Requests sent"
          value={sent}
          href={`/admin/linkedin/leads?status=request_sent${productId ? `&product=${productId}` : ""}`}
          hint="Ever contacted"
          tone="orange"
        />
        <StatLink
          label="Pending"
          value={requestSent + pending}
          href={`/admin/linkedin/leads?status=pending${productId ? `&product=${productId}` : ""}`}
          hint="Awaiting approval"
          tone="orange"
        />
        <StatLink
          label="Approved"
          value={approved}
          href={`/admin/linkedin/leads?status=approved${productId ? `&product=${productId}` : ""}`}
          hint={`${approvalRate}% approval rate`}
          tone="green"
        />
      </div>

      <Section title="By status">
        <div className="flex flex-wrap gap-3 text-sm">
          {(
            [
              ["not_contacted", notContacted],
              ["request_sent", requestSent],
              ["pending", pending],
              ["approved", approved],
              ["withdrawn", withdrawn],
              ["rejected", rejected],
            ] as const
          ).map(([s, n]) => (
            <Link
              key={s}
              href={`/admin/linkedin/leads?status=${s}${productId ? `&product=${productId}` : ""}`}
              className="inline-flex items-center gap-2 rounded-[3px] border border-[#E7E2E3] px-3 py-2 hover:border-[var(--blue)]"
            >
              <LinkedInStatusPill status={s} />
              <strong>{n}</strong>
            </Link>
          ))}
        </div>
      </Section>

      <Section title="By product">
        {byProduct.every((p) => p.total === 0) ? (
          <EmptyNote>
            No LinkedIn leads yet.{" "}
            <Link href="/admin/linkedin/research" className="font-semibold text-[var(--blue)]">
              Run research
            </Link>{" "}
            or import a CSV.
          </EmptyNote>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E7E2E3] text-xs uppercase tracking-wide text-[#7A7275]">
                  <th className="py-2 pr-3">Product</th>
                  <th className="py-2 pr-3">Total</th>
                  <th className="py-2 pr-3">Not contacted</th>
                  <th className="py-2 pr-3">Pending</th>
                  <th className="py-2 pr-3">Approved</th>
                </tr>
              </thead>
              <tbody>
                {byProduct.map((p) => (
                  <tr key={p.id} className="border-b border-[#F0E8EA]">
                    <td className="py-2.5 pr-3 font-semibold">
                      <Link
                        href={`/admin/linkedin/leads?product=${p.id}`}
                        className="text-[var(--blue)]"
                      >
                        {p.code} · {p.slug || p.name}
                      </Link>
                    </td>
                    <td className="py-2.5 pr-3">{p.total}</td>
                    <td className="py-2.5 pr-3">{p.map.not_contacted ?? 0}</td>
                    <td className="py-2.5 pr-3">
                      {(p.map.request_sent ?? 0) + (p.map.pending ?? 0)}
                    </td>
                    <td className="py-2.5 pr-3">{p.map.approved ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section
          title={`Overdue pending (${OVERDUE_DAYS}+ days)`}
          action={
            overdue.length ? <Pill tone="warn">{overdue.length}</Pill> : null
          }
        >
          {overdue.length === 0 ? (
            <EmptyNote>Nothing overdue.</EmptyNote>
          ) : (
            <ul className="space-y-2 text-sm">
              {overdue.map((l) => (
                <li key={l.id} className="flex flex-wrap justify-between gap-2">
                  <Link
                    href={`/admin/linkedin/leads/${l.id}`}
                    className="font-semibold text-[var(--blue)]"
                  >
                    {l.name}
                  </Link>
                  <span className="text-[#7A7275]">
                    {l.product.code}
                    {l.assignedTo ? ` · ${l.assignedTo.name}` : ""} ·{" "}
                    {statusLabel(l.connectionStatus)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Recently approved">
          {recentApproved.length === 0 ? (
            <EmptyNote>No approvals yet.</EmptyNote>
          ) : (
            <ul className="space-y-2 text-sm">
              {recentApproved.map((l) => (
                <li key={l.id} className="flex flex-wrap justify-between gap-2">
                  <Link
                    href={`/admin/linkedin/leads/${l.id}`}
                    className="font-semibold text-[var(--blue)]"
                  >
                    {l.name}
                  </Link>
                  <span className="text-[#7A7275]">
                    {l.product.code}
                    {l.approvedAt
                      ? ` · ${l.approvedAt.toLocaleDateString()}`
                      : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </AdminShell>
  );
}

import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireManager } from "@/lib/auth";
import { RESEARCH_STATUSES } from "@/lib/research";
import { prospectOrgWhere, resolveScope, withParams } from "@/lib/admin-stats";
import { AdminShell } from "@/components/chi/admin-shell";
import {
  EmptyNote,
  Pill,
  ProductSelector,
  Section,
  StatLink,
} from "@/components/chi/admin-ui";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

function statusTone(status: string): "ok" | "warn" | "danger" | "neutral" {
  if (status === "Published") return "ok";
  if (status === "Needs review") return "warn";
  if (status === "Stale") return "danger";
  return "neutral";
}

export default async function AdminProspectsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    product?: string;
    page?: string;
  }>;
}) {
  const user = await requireManager();
  const sp = await searchParams;
  const scope = await resolveScope(user, sp.product);
  const q = (sp.q ?? "").trim();
  const status = (sp.status ?? "").trim();
  const page = Math.max(1, Number(sp.page) || 1);

  const base = prospectOrgWhere(scope);
  const where: Prisma.OrganizationWhereInput = {
    ...base,
    ...(status ? { researchStatus: status } : {}),
    ...(q
      ? {
          OR: [
            { orgName: { contains: q, mode: "insensitive" } },
            { websiteDomain: { contains: q, mode: "insensitive" } },
            { industry: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [orgs, matching, total, published, contacts, withEmail] =
    await Promise.all([
      prisma.organization.findMany({
        where,
        include: {
          _count: {
            select: {
              contacts: { where: { isDeleted: false } },
              leads: { where: { isDeleted: false } },
            },
          },
        },
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
      prisma.organization.count({ where }),
      prisma.organization.count({ where: base }),
      prisma.organization.count({ where: { ...base, researchStatus: "Published" } }),
      prisma.contact.count({
        where: { isDeleted: false, organization: base },
      }),
      prisma.contact.count({
        where: { isDeleted: false, email: { not: null }, organization: base },
      }),
    ]);

  const pages = Math.max(1, Math.ceil(matching / PAGE_SIZE));
  const link = (p: number) =>
    withParams("/admin/prospects", {
      product: scope.selectedId,
      q: q || null,
      status: status || null,
      page: p > 1 ? String(p) : null,
    });

  return (
    <AdminShell
      eyebrow={scope.isSuper ? "Super admin · Prospect data" : "Product admin · Prospect data"}
      title="Prospect data"
    >
      <p className="text-[15px] text-[#5C5557]">
        Organizations and decision-makers sellers work from. Open a company to
        research, enrich and convert contacts into prospects.
      </p>

      <ProductSelector
        basePath="/admin/prospects"
        products={scope.products}
        selectedId={scope.selectedId}
        allLabel={scope.isSuper ? "All products" : "All my products"}
      />

      <div className="flex flex-wrap gap-2">
        <Link href="/admin/import" className="lp-btn lp-btn-amber !min-h-10 !px-4 text-sm">
          Import prospects
        </Link>
        <Link href="/research/new" className="lp-btn lp-btn-ghost !min-h-10 !px-4 text-sm">
          New research org
        </Link>
        {scope.isSuper ? (
          <>
            <Link href="/research/sources" className="lp-btn lp-btn-ghost !min-h-10 !px-4 text-sm">
              Sources
            </Link>
            <Link href="/research/privacy" className="lp-btn lp-btn-ghost !min-h-10 !px-4 text-sm">
              Privacy
            </Link>
          </>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatLink
          label="Organizations"
          value={total}
          href={withParams("/admin/prospects", { product: scope.selectedId })}
        />
        <StatLink
          label="Published"
          value={published}
          href={withParams("/admin/prospects", {
            product: scope.selectedId,
            status: "Published",
          })}
          hint={total ? `${Math.round((published / total) * 100)}% of orgs` : undefined}
          tone="green"
        />
        <StatLink
          label="Contacts"
          value={contacts}
          href={withParams("/admin/prospects", { product: scope.selectedId })}
        />
        <StatLink
          label="Contacts with email"
          value={withEmail}
          href={withParams("/admin/prospects", { product: scope.selectedId })}
        />
      </div>

      <Section title={`Organizations (${matching})`}>
        <form method="get" className="mb-4 flex flex-wrap gap-2">
          {scope.selectedId ? (
            <input type="hidden" name="product" value={scope.selectedId} />
          ) : null}
          <input
            name="q"
            defaultValue={q}
            placeholder="Search company, domain, industry…"
            className="lp-field min-w-56 flex-1"
          />
          <select name="status" defaultValue={status} className="lp-field">
            <option value="">All statuses</option>
            {RESEARCH_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <button type="submit" className="lp-btn lp-btn-amber !min-h-10 !px-4 text-sm">
            Search
          </button>
          {q || status ? (
            <Link
              href={withParams("/admin/prospects", { product: scope.selectedId })}
              className="lp-btn lp-btn-ghost !min-h-10 !px-4 text-sm"
            >
              Clear
            </Link>
          ) : null}
        </form>

        {orgs.length === 0 ? (
          <EmptyNote>
            No organizations here yet.{" "}
            <Link href="/admin/import" className="font-semibold text-[var(--blue)]">
              Import a prospect batch
            </Link>{" "}
            or{" "}
            <Link href="/research/new" className="font-semibold text-[var(--blue)]">
              add one
            </Link>
            .
          </EmptyNote>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="text-[11px] uppercase tracking-wide text-[#7A7275]">
                <tr>
                  <th className="pb-2 pr-3">Company</th>
                  <th className="pb-2 pr-3">Website</th>
                  <th className="pb-2 pr-3">Industry</th>
                  <th className="pb-2 pr-3">Country</th>
                  <th className="pb-2 pr-3">Status</th>
                  <th className="pb-2 pr-3">Contacts</th>
                  <th className="pb-2">Leads</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E8EA]">
                {orgs.map((org) => (
                  <tr key={org.id} className="align-top">
                    <td className="py-2.5 pr-3 font-semibold">
                      <Link
                        href={`/research/${org.id}`}
                        className="text-[var(--blue)] hover:underline"
                      >
                        {org.orgName}
                      </Link>
                    </td>
                    <td className="py-2.5 pr-3">
                      {org.websiteDomain ? (
                        <a
                          href={`https://${org.websiteDomain}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[var(--blue)] hover:underline"
                        >
                          {org.websiteDomain}
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-2.5 pr-3">{org.industry || "—"}</td>
                    <td className="py-2.5 pr-3">{org.country || "—"}</td>
                    <td className="py-2.5 pr-3">
                      <Pill tone={statusTone(org.researchStatus)}>
                        {org.researchStatus}
                      </Pill>
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums">{org._count.contacts}</td>
                    <td className="py-2.5 tabular-nums">{org._count.leads}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pages > 1 ? (
          <div className="mt-4 flex items-center justify-between text-sm">
            <span className="text-[#5C5557]">
              Page {page} of {pages}
            </span>
            <div className="flex gap-3">
              {page > 1 ? (
                <Link href={link(page - 1)} className="font-semibold text-[var(--blue)]">
                  ← Previous
                </Link>
              ) : null}
              {page < pages ? (
                <Link href={link(page + 1)} className="font-semibold text-[var(--blue)]">
                  Next →
                </Link>
              ) : null}
            </div>
          </div>
        ) : null}
      </Section>
    </AdminShell>
  );
}

import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/auth";
import { LINKEDIN_STATUSES, statusLabel } from "@/lib/linkedin";
import { AdminShell } from "@/components/chi/admin-shell";
import { LinkedInLeadsManager } from "@/components/chi/linkedin-leads-manager";

export const dynamic = "force-dynamic";

export default async function LinkedInLeadsPage({
  searchParams,
}: {
  searchParams: Promise<{
    product?: string;
    status?: string;
    q?: string;
  }>;
}) {
  await requireSuperAdmin();
  const sp = await searchParams;
  const status = LINKEDIN_STATUSES.includes(
    sp.status as (typeof LINKEDIN_STATUSES)[number],
  )
    ? sp.status
    : undefined;
  const q = sp.q?.trim() || undefined;

  const products = await prisma.product.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, code: true, name: true, slug: true },
  });
  const productId = products.some((p) => p.id === sp.product)
    ? sp.product
    : undefined;

  const leads = await prisma.linkedInLead.findMany({
    where: {
      isDeleted: false,
      ...(productId ? { productId } : {}),
      ...(status ? { connectionStatus: status } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { company: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
              { linkedinUrl: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: {
      product: { select: { code: true } },
      assignedTo: { select: { name: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });

  const qs = (extra: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = {
      product: productId,
      status,
      q,
      ...extra,
    };
    for (const [k, v] of Object.entries(merged)) {
      if (v) p.set(k, v);
    }
    const s = p.toString();
    return s ? `?${s}` : "";
  };

  return (
    <AdminShell eyebrow="Super admin · LinkedIn" title="Connection leads">
      <p className="text-[15px] text-[#5C5557]">
        People tracked for LinkedIn outreach. Open their profile on LinkedIn,
        then mark status here.
      </p>

      <form className="flex flex-wrap gap-2" method="get">
        {productId ? (
          <input type="hidden" name="product" value={productId} />
        ) : null}
        {status ? <input type="hidden" name="status" value={status} /> : null}
        <input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Search name, company, URL…"
          className="lp-field min-w-[220px] flex-1"
        />
        <button type="submit" className="lp-btn lp-btn-ghost !min-h-10 !px-4 text-sm">
          Search
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        <Link
          href={`/admin/linkedin/leads${qs({ status: undefined })}`}
          className={
            !status
              ? "rounded-full bg-[#E7E2E3] px-3 py-1 text-xs font-semibold text-[var(--ink)] ring-1 ring-[#C9C2C4]"
              : "rounded-full border border-[#D4CDCF] px-3 py-1 text-xs"
          }
        >
          All
        </Link>
        {LINKEDIN_STATUSES.map((s) => (
          <Link
            key={s}
            href={`/admin/linkedin/leads${qs({ status: s })}`}
            className={
              status === s
                ? "rounded-full bg-[#E7E2E3] px-3 py-1 text-xs font-semibold text-[var(--ink)] ring-1 ring-[#C9C2C4]"
                : "rounded-full border border-[#D4CDCF] px-3 py-1 text-xs"
            }
          >
            {statusLabel(s)}
          </Link>
        ))}
      </div>

      {products.length > 1 ? (
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/admin/linkedin/leads${qs({ product: undefined })}`}
            className={
              !productId
                ? "rounded-full bg-[var(--blue)] px-3 py-1 text-xs font-semibold text-white"
                : "rounded-full border border-[#D4CDCF] px-3 py-1 text-xs"
            }
          >
            All products
          </Link>
          {products.map((p) => (
            <Link
              key={p.id}
              href={`/admin/linkedin/leads${qs({ product: p.id })}`}
              className={
                productId === p.id
                  ? "rounded-full bg-[var(--blue)] px-3 py-1 text-xs font-semibold text-white"
                  : "rounded-full border border-[#D4CDCF] px-3 py-1 text-xs"
              }
            >
              {p.code}
            </Link>
          ))}
        </div>
      ) : null}

      <LinkedInLeadsManager
        rows={leads.map((l) => ({
          id: l.id,
          name: l.name,
          designation: l.designation,
          company: l.company,
          linkedinUrl: l.linkedinUrl,
          connectionStatus: l.connectionStatus,
          relevanceScore: l.relevanceScore,
          productCode: l.product.code,
          productId: l.productId,
          assignedToName: l.assignedTo?.name ?? null,
          requestSentAt: l.requestSentAt?.toISOString() ?? null,
        }))}
        products={products.map((p) => ({
          id: p.id,
          code: p.code,
          name: p.slug || p.name,
        }))}
      />
    </AdminShell>
  );
}

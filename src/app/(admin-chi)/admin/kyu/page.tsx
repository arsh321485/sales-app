import Link from "next/link";
import { requireManager } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { resolveScope, sellerWhere, withParams } from "@/lib/admin-stats";
import { AdminShell } from "@/components/chi/admin-shell";
import { ProductSelector, Section } from "@/components/chi/admin-ui";
import { KyuAdminList } from "@/components/chi/kyu-admin-list";

export const dynamic = "force-dynamic";

const FILTERS = [
  ["all", "All"],
  ["pending", "Needs review"],
  ["action_needed", "Action needed"],
  ["verified", "Verified"],
  ["not_started", "Not started"],
] as const;

export default async function AdminKyuPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string; status?: string }>;
}) {
  const user = await requireManager();
  const sp = await searchParams;
  const scope = await resolveScope(user, sp.product);
  const filter = FILTERS.some(([f]) => f === sp.status) ? sp.status! : "all";

  const sellers = await prisma.user.findMany({
    where: sellerWhere(scope),
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      kyuStatus: true,
      kyuProvider: true,
      kyuExternalId: true,
      bankAccountName: true,
      bankIban: true,
      kyuIdDocUrl: true,
      kyuAddressDocUrl: true,
      kyuBankLetterUrl: true,
    },
  });

  const counts: Record<string, number> = {
    all: sellers.length,
    pending: 0,
    action_needed: 0,
    verified: 0,
    not_started: 0,
  };
  for (const s of sellers) {
    const k = s.kyuStatus || "not_started";
    if (k === "verified") counts.verified++;
    else if (k === "action_needed") counts.action_needed++;
    else if (k === "not_started") counts.not_started++;
    else counts.pending++; // submitted / pending / in_review …
  }

  const rows = sellers.filter((s) => {
    const k = s.kyuStatus || "not_started";
    if (filter === "all") return true;
    if (filter === "pending")
      return !["verified", "action_needed", "not_started"].includes(k);
    return k === filter;
  });

  return (
    <AdminShell
      eyebrow={`${scope.isSuper ? "Super admin" : "Product admin"} · Know your user`}
      title="Know your user"
    >
      <p className="text-[15px] text-[#5C5557]">
        Identity and payout-bank checks for every seller
        {scope.isSuper ? "" : " on your products"}. Vendor webhooks update status
        automatically when Persona/Sumsub are configured; otherwise verify or
        request action here.
      </p>

      <ProductSelector
        basePath="/admin/kyu"
        products={scope.products}
        selectedId={scope.selectedId}
        allLabel={scope.isSuper ? "All products" : "All my products"}
        extraParams={{ status: filter === "all" ? null : filter }}
      />

      <Section
        title={`Sellers (${rows.length})`}
        action={
          <div className="flex flex-wrap gap-2">
            {FILTERS.map(([f, label]) => (
              <Link
                key={f}
                href={withParams("/admin/kyu", {
                  product: scope.selectedId,
                  status: f === "all" ? null : f,
                })}
                className={
                  filter === f
                    ? "rounded-full bg-[#E7E2E3] px-3 py-1 text-xs font-semibold text-[var(--ink)] ring-1 ring-[#C9C2C4]"
                    : "rounded-full border border-[#D4CDCF] px-3 py-1 text-xs font-medium text-[#5C5557] hover:border-[var(--ink)]"
                }
              >
                {label} ({counts[f]})
              </Link>
            ))}
          </div>
        }
      >
        <KyuAdminList
          rows={rows.map((s) => ({
            ...s,
            kyuStatus: s.kyuStatus || "not_started",
            bankIban: s.bankIban ? `${s.bankIban.slice(0, 4)}…` : null,
          }))}
        />
      </Section>
    </AdminShell>
  );
}

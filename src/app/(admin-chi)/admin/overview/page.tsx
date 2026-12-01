import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireManager } from "@/lib/auth";
import { localDayKey } from "@/lib/customerchi";
import { DeliverableDecide } from "@/components/chi/deliverable-decide";
import { AdminShell } from "@/components/chi/admin-shell";

export const dynamic = "force-dynamic";

export default async function ProductAdminOverviewPage() {
  const user = await requireManager();
  const day = localDayKey();

  const assignments = await prisma.productAdminAssignment.findMany({
    where: { userId: user.id },
    include: { product: true },
  });
  const productIds =
    user.role === "SuperAdmin"
      ? (await prisma.product.findMany({ where: { isActive: true } })).map((p) => p.id)
      : assignments.map((a) => a.productId);

  const scopeIds = productIds.length ? productIds : ["000000000000000000000000"];

  const [deliverables, checkedIn, sellers, pendingKyu] = await Promise.all([
    prisma.deliverable.findMany({
      where: {
        productId: { in: scopeIds },
        status: { in: ["in_review", "on_hold_kyu"] },
      },
      include: { seller: true },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.checkIn.count({ where: { day } }),
    prisma.user.count({
      where: { role: { in: ["Seller", "SalesMember"] }, isActive: true },
    }),
    prisma.user.count({
      where: { kyuStatus: { in: ["submitted", "under_review"] } },
    }),
  ]);

  return (
    <AdminShell eyebrow="Product admin · Overview" title="Your products">
      <p className="text-[15px] text-[#5C5557]">
        {assignments.length
          ? assignments
              .map((a) => `${a.product.slug || a.product.name} (${a.coverage})`)
              .join(" · ")
          : "All products (super admin)"}
      </p>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Sellers", sellers],
          ["Checked in today", checkedIn],
          ["KYU queue", pendingKyu],
          ["Payouts waiting", deliverables.length],
        ].map(([label, value]) => (
          <div
            key={String(label)}
            className="rounded-md border border-[#E7E2E3] bg-white p-5"
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-[#7A7275]">
              {label}
            </p>
            <p
              className="mt-2 text-4xl font-bold text-[var(--blue)]"
              style={{ fontStretch: "118%" }}
            >
              {value}
            </p>
          </div>
        ))}
      </div>

      <p className="text-sm text-[#5C5557]">
        Shortcuts:{" "}
        <Link href="/admin/payouts" className="font-semibold text-[var(--blue)] underline-offset-2 hover:underline">
          Run payouts
        </Link>
        {" · "}
        <Link href="/admin/kyu" className="font-semibold text-[var(--blue)] underline-offset-2 hover:underline">
          KYU queue
        </Link>
        {" · "}
        <Link href="/admin/integrations" className="font-semibold text-[var(--blue)] underline-offset-2 hover:underline">
          Integrations
        </Link>
      </p>

      <section className="rounded-md border border-[#E7E2E3] bg-white p-5 sm:p-6">
        <h2 className="text-xl font-bold">Deliverables — approve or reject</h2>
        <ul className="mt-5 space-y-3">
          {deliverables.length === 0 ? (
            <li className="text-sm text-[#5C5557]">Nothing waiting right now.</li>
          ) : (
            deliverables.map((d) => (
              <li
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[3px] border border-[#F0E8EA] px-4 py-3"
              >
                <div>
                  <p className="font-semibold">
                    {d.type} · ${d.amountUsd}
                  </p>
                  <p className="text-sm text-[#5C5557]">
                    {d.seller?.name ?? "Seller"} · {d.status.replace(/_/g, " ")} · KYU{" "}
                    {d.seller?.kyuStatus}
                  </p>
                </div>
                <DeliverableDecide id={d.id} />
              </li>
            ))
          )}
        </ul>
      </section>
    </AdminShell>
  );
}

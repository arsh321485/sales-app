import { prisma } from "@/lib/db";
import { requireCheckedIn } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function SellerProductsPage() {
  const user = await requireCheckedIn();
  const certs = await prisma.sellerCertification.findMany({
    where: { userId: user.id },
    include: {
      product: { include: { resources: { where: { isActive: true } }, campaigns: true } },
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--orange)]">
          Seller · Products
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">Selling kit</h1>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {certs.map((c) => (
          <section key={c.id} className="chi-card p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-bold">{c.product.name}</h2>
              <span className="chi-pill bg-[var(--pink)] text-[var(--ink)]">
                {c.status.replace(/_/g, " ")}
              </span>
            </div>
            <h3 className="mt-4 text-xs font-semibold uppercase text-[var(--muted)]">
              Kit files
            </h3>
            <ul className="mt-2 space-y-1 text-sm">
              {c.product.resources.map((r) => (
                <li key={r.id}>
                  <a
                    href={r.sharePointUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[var(--blue)] hover:underline"
                  >
                    {r.title} · {r.resourceType}
                  </a>
                </li>
              ))}
              {c.product.resources.length === 0 ? (
                <li className="text-[var(--muted)]">No kit uploaded yet</li>
              ) : null}
            </ul>
            <h3 className="mt-4 text-xs font-semibold uppercase text-[var(--muted)]">
              Campaigns
            </h3>
            <ul className="mt-2 space-y-1 text-sm">
              {c.product.campaigns.map((camp) => (
                <li key={camp.id}>
                  {camp.name} · {camp.status}
                </li>
              ))}
              {c.product.campaigns.length === 0 ? (
                <li className="text-[var(--muted)]">No active campaigns</li>
              ) : null}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

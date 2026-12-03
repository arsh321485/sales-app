import { prisma } from "@/lib/db";
import { requireCheckedIn } from "@/lib/auth";
import { AddSocialToWork } from "@/components/chi/add-social-to-work";

export const dynamic = "force-dynamic";

export default async function SellerSocialPage() {
  const user = await requireCheckedIn();
  const certs = await prisma.sellerCertification.findMany({
    where: { userId: user.id, status: "certified" },
    select: { productId: true },
  });
  const productIds = certs.map((c) => c.productId);

  const engagers = await prisma.socialEngager.findMany({
    where: {
      productId: { in: productIds.length ? productIds : ["000000000000000000000000"] },
      status: { in: ["new", "assigned"] },
    },
    orderBy: [{ isDemoRequest: "desc" }, { createdAt: "desc" }],
    take: 50,
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--orange)]">
          Seller · Social
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">Engagers</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Demo requests first. Add to Work creates a lead at step 1.
        </p>
      </div>
      <ul className="space-y-3">
        {engagers.map((e) => (
          <li key={e.id} className="chi-card flex flex-wrap items-start justify-between gap-3 p-4">
            <div>
              {e.isDemoRequest ? (
                <span className="chi-pill bg-[var(--orange)] text-white">Demo request</span>
              ) : null}
              <p className="mt-1 font-semibold">
                {e.authorName || e.authorHandle || "Unknown"}
              </p>
              <p className="text-sm text-[var(--muted)]">{e.commentText}</p>
              <p className="mt-1 text-xs text-[var(--muted)]">
                {e.platform} · {e.status}
              </p>
            </div>
            <AddSocialToWork engagerId={e.id} />
          </li>
        ))}
        {engagers.length === 0 ? (
          <li className="chi-card p-6 text-sm text-[var(--muted)]">
            No social leads yet. Product admin adds engagers under Admin → Social
            (Buffer sync or manual / Zapier).
          </li>
        ) : null}
      </ul>
    </div>
  );
}

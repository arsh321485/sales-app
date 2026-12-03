import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { isSuperAdminRole } from "@/lib/customerchi";
import { ChiLogo } from "@/components/chi/logo";

export const dynamic = "force-dynamic";

export default async function SuperAdminHomePage() {
  const user = await requireUser();
  if (!isSuperAdminRole(user.role)) redirect("/admin/overview");

  const [products, sellers, pendingKyu, deliverables, admins, productRows] =
    await Promise.all([
      prisma.product.count({ where: { isActive: true } }),
      prisma.user.count({ where: { role: { in: ["Seller", "SalesMember"] } } }),
      prisma.user.count({
        where: { kyuStatus: { in: ["submitted", "under_review"] } },
      }),
      prisma.deliverable.count({
        where: { status: { in: ["in_review", "approved"] } },
      }),
      prisma.productAdminAssignment.count(),
      prisma.product.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
      }),
    ]);

  const links = [
    { href: "/admin/overview", label: "Overview", desc: "Approve deliverables" },
    { href: "/admin/payouts", label: "Payouts", desc: "Run Stripe/Wise/manual batches" },
    { href: "/admin/kyu", label: "Know your user", desc: "Vendor + manual identity review" },
    { href: "/admin/integrations", label: "Integrations", desc: "Sendy, Zoom, Slack status" },
    {
      href: "/admin/tasks",
      label: "Day plans",
      desc: "Assign today’s tasks to a specific seller",
    },
    {
      href: "/admin/social",
      label: "Social / Buffer",
      desc: "Sync Buffer posts and add engagers for sellers",
    },
    { href: "/admin/goals", label: "Goals", desc: "Daily and weekly seller targets" },
    { href: "/admin/campaigns", label: "Campaigns", desc: "Product follow-up campaigns" },
    {
      href: "/admin/users",
      label: "Users and products",
      desc: "Sellers, roles, Lead IDs, teams",
    },
    { href: "/research", label: "Prospect data", desc: "Organizations and research profiles" },
    { href: "/import", label: "Import prospects", desc: "Upload weekly prospect batches" },
  ];

  return (
    <div className="min-h-screen bg-[#FFF8F2] text-[var(--ink)]">
      <header className="lp-wrap flex items-center justify-between py-5">
        <ChiLogo />
        <div className="flex gap-4 text-sm">
          <Link href="/admin/overview" className="lp-nav">
            Product admin
          </Link>
          <form action="/api/auth/logout" method="POST">
            <button type="submit" className="lp-nav">
              Sign out
            </button>
          </form>
        </div>
      </header>

      <main className="lp-wrap space-y-8 pb-16">
        <div>
          <p className="lp-eyebrow text-[var(--orange)]">Super admin · Overview</p>
          <h1
            className="mt-2 text-[clamp(28px,3.5vw,40px)] font-bold leading-[1.1]"
            style={{ fontStretch: "118%" }}
          >
            Everything
          </h1>
          <p className="mt-2 text-[15px] text-[#5C5557]">
            Products, sellers, KYU, payouts, selling kit and integrations.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            ["Products", products],
            ["Sellers", sellers],
            ["KYU queue", pendingKyu],
            ["Deliverables open", deliverables],
            ["Admin assignments", admins],
          ].map(([label, value]) => (
            <div
              key={String(label)}
              className="rounded-md border border-[#E7E2E3] bg-white p-4"
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-[#7A7275]">
                {label}
              </p>
              <p
                className="mt-1 text-3xl font-bold text-[var(--blue)]"
                style={{ fontStretch: "118%" }}
              >
                {value}
              </p>
            </div>
          ))}
        </div>

        <section className="rounded-md border border-[#E7E2E3] bg-white p-5 sm:p-6">
          <h2 className="text-xl font-bold">Products live now</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {productRows.map((p) => (
              <li
                key={p.id}
                className="flex items-center gap-2 rounded-[3px] border border-[#E7E2E3] bg-[#FFF8F2] px-3 py-2 text-sm font-medium"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--amber)] text-[11px] font-bold">
                  {p.code}
                </span>
                {p.slug || p.name}
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-md border border-[#E7E2E3] bg-white p-5 sm:p-6">
          <h2 className="text-xl font-bold">Go to</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className="block rounded-[3px] border border-[#E7E2E3] px-4 py-3 hover:border-[var(--blue)]"
                >
                  <span className="font-semibold text-[var(--blue)]">{l.label}</span>
                  <span className="mt-1 block text-sm text-[#5C5557]">{l.desc}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}

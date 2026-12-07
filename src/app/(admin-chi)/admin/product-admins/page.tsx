import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/auth";
import { AdminShell } from "@/components/chi/admin-shell";
import { Section } from "@/components/chi/admin-ui";
import { ProductAdminsManager } from "@/components/chi/product-admins-manager";

export const dynamic = "force-dynamic";

export default async function AdminProductAdminsPage() {
  await requireSuperAdmin();

  const [admins, products, assignments] = await Promise.all([
    prisma.user.findMany({
      where: { role: { in: ["ProductAdmin", "SalesManager"] } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, email: true, isActive: true },
    }),
    prisma.product.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, code: true, name: true, slug: true },
    }),
    prisma.productAdminAssignment.findMany(),
  ]);

  const byUser = new Map<string, Record<string, "lead" | "backup">>();
  for (const a of assignments) {
    const row = byUser.get(a.userId) ?? {};
    row[a.productId] = a.coverage === "backup" ? "backup" : "lead";
    byUser.set(a.userId, row);
  }

  return (
    <AdminShell eyebrow="Super admin · Product admins" title="Product admins">
      <p className="text-[15px] text-[#5C5557]">
        Decide which product each admin runs. Product admins only see sellers,
        prospects, goals and payouts for the products assigned here.
      </p>
      <Section
        title="Assignments"
        action={
          <Link
            href="/admin/users"
            className="text-sm font-semibold text-[var(--blue)] hover:underline"
          >
            Create a product admin →
          </Link>
        }
      >
        <ProductAdminsManager
          admins={admins.map((a) => ({
            ...a,
            assignments: byUser.get(a.id) ?? {},
          }))}
          products={products.map((p) => ({
            id: p.id,
            code: p.code,
            label: p.slug || p.name,
          }))}
        />
      </Section>
    </AdminShell>
  );
}

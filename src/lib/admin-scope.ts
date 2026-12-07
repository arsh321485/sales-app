import { prisma } from "@/lib/db";
import type { SessionUser } from "@/lib/auth";
import { isSuperAdminRole } from "@/lib/customerchi";

/** Product IDs this manager may administer. SuperAdmin = all active. */
export async function managerProductIds(user: SessionUser): Promise<string[]> {
  if (isSuperAdminRole(user.role)) {
    const products = await prisma.product.findMany({
      where: { isActive: true },
      select: { id: true },
    });
    return products.map((p) => p.id);
  }
  const rows = await prisma.productAdminAssignment.findMany({
    where: { userId: user.id },
    select: { productId: true },
  });
  return rows.map((r) => r.productId);
}

/** True when this manager may change data for the product. */
export async function canManageProduct(
  user: SessionUser,
  productId: string,
): Promise<boolean> {
  if (isSuperAdminRole(user.role)) return true;
  const ids = await managerProductIds(user);
  return ids.includes(productId);
}

/** Sellers the manager can assign work to (certified / active sellers). */
export async function managerSellers(productIds: string[]) {
  if (!productIds.length) return [];
  const certs = await prisma.sellerCertification.findMany({
    where: {
      productId: { in: productIds },
      status: "certified",
    },
    select: { userId: true },
  });
  const ids = [...new Set(certs.map((c) => c.userId))];
  if (!ids.length) {
    return prisma.user.findMany({
      where: {
        isActive: true,
        role: { in: ["Seller", "SalesMember"] },
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true, email: true, role: true },
    });
  }
  return prisma.user.findMany({
    where: {
      id: { in: ids },
      isActive: true,
    },
    orderBy: { name: "asc" },
    select: { id: true, name: true, email: true, role: true },
  });
}

export function assertProductInScope(
  productId: string | null | undefined,
  scope: string[],
): boolean {
  if (!productId) return true;
  return scope.includes(productId);
}

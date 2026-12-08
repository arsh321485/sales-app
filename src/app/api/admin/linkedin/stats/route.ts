import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { isSuperAdminRole } from "@/lib/customerchi";
import { overdueCutoff, LINKEDIN_STATUSES } from "@/lib/linkedin";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user || !isSuperAdminRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const productId = new URL(req.url).searchParams.get("productId") || undefined;
  const base = { isDeleted: false, ...(productId ? { productId } : {}) };
  const cutoff = overdueCutoff();

  const [total, byStatus, overdue, recentApproved, products] = await Promise.all([
    prisma.linkedInLead.count({ where: base }),
    Promise.all(
      LINKEDIN_STATUSES.map(async (s) => ({
        status: s,
        count: await prisma.linkedInLead.count({
          where: { ...base, connectionStatus: s },
        }),
      })),
    ),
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
        product: { select: { code: true, name: true } },
        assignedTo: { select: { name: true } },
      },
      orderBy: { requestSentAt: "asc" },
      take: 25,
    }),
    prisma.linkedInLead.findMany({
      where: { ...base, connectionStatus: "approved" },
      include: {
        product: { select: { code: true, name: true } },
        assignedTo: { select: { name: true } },
      },
      orderBy: { approvedAt: "desc" },
      take: 15,
    }),
    prisma.product.findMany({
      where: { isActive: true },
      select: { id: true, code: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const byProduct = await Promise.all(
    products.map(async (p) => {
      const counts = await Promise.all(
        LINKEDIN_STATUSES.map(async (s) =>
          prisma.linkedInLead.count({
            where: {
              isDeleted: false,
              productId: p.id,
              connectionStatus: s,
            },
          }),
        ),
      );
      const map = Object.fromEntries(
        LINKEDIN_STATUSES.map((s, i) => [s, counts[i]]),
      );
      return {
        productId: p.id,
        code: p.code,
        name: p.name,
        total: counts.reduce((a, b) => a + b, 0),
        ...map,
      };
    }),
  );

  const sent =
    (byStatus.find((s) => s.status === "request_sent")?.count ?? 0) +
    (byStatus.find((s) => s.status === "pending")?.count ?? 0) +
    (byStatus.find((s) => s.status === "approved")?.count ?? 0) +
    (byStatus.find((s) => s.status === "withdrawn")?.count ?? 0) +
    (byStatus.find((s) => s.status === "rejected")?.count ?? 0);
  const approved = byStatus.find((s) => s.status === "approved")?.count ?? 0;
  const pending =
    (byStatus.find((s) => s.status === "request_sent")?.count ?? 0) +
    (byStatus.find((s) => s.status === "pending")?.count ?? 0);

  return NextResponse.json({
    totals: {
      total,
      requestsSent: sent,
      pending,
      approved,
      overdue: overdue.length,
      approvalRate: sent > 0 ? Math.round((approved / sent) * 100) : 0,
    },
    byStatus,
    byProduct: byProduct.filter((p) => p.total > 0 || !productId),
    overdue,
    recentApproved,
  });
}

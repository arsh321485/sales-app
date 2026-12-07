import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, isManagerRole } from "@/lib/auth";
import { managerProductIds } from "@/lib/admin-scope";
import { localDayKey } from "@/lib/customerchi";
import { metricLabel } from "@/lib/seller-progress";

/** Materialize active day goals into SellerDayTask rows for one seller/day. */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const sellerId = String(body.sellerId ?? "");
  const day = String(body.day ?? localDayKey());
  if (!sellerId || !/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    return NextResponse.json(
      { error: "sellerId and day required" },
      { status: 400 },
    );
  }

  const scope = await managerProductIds(user);
  const goals = await prisma.sellerGoal.findMany({
    where: {
      isActive: true,
      period: "day",
      OR: [{ sellerId: null }, { sellerId }],
      AND: [
        {
          OR: [
            { productId: null },
            ...(scope.length ? [{ productId: { in: scope } }] : []),
          ],
        },
      ],
    },
  });

  if (!goals.length) {
    return NextResponse.json(
      { error: "No active day goals to copy. Create day goals first." },
      { status: 400 },
    );
  }

  const existing = await prisma.sellerDayTask.findMany({
    where: { sellerId, day, status: { not: "cancelled" } },
    select: { title: true },
  });
  const titles = new Set(existing.map((t) => t.title.toLowerCase()));
  let sort = existing.length;
  const created = [];

  for (const g of goals) {
    const title = g.name || metricLabel(g.metric);
    if (titles.has(title.toLowerCase())) continue;
    const step =
      g.metric === "discovery_calls"
        ? "2_discovery"
        : g.metric === "demos"
          ? "3_demo"
          : g.metric === "signups"
            ? "4_proposal"
            : "1_prospecting";
    const task = await prisma.sellerDayTask.create({
      data: {
        sellerId,
        day,
        title,
        step,
        metric: g.metric,
        target: g.target,
        productId: g.productId,
        createdById: user.id,
        sortOrder: ++sort,
        status: "open",
      },
    });
    created.push(task);
    titles.add(title.toLowerCase());
  }

  return NextResponse.json({
    created: created.length,
    skipped: goals.length - created.length,
    goals: goals.length,
    tasks: created,
  });
}

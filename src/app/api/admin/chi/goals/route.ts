import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, isManagerRole } from "@/lib/auth";
import {
  assertProductInScope,
  managerProductIds,
} from "@/lib/admin-scope";
import { GOAL_METRICS } from "@/lib/seller-progress";

export async function GET() {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const scope = await managerProductIds(user);
  const goals = await prisma.sellerGoal.findMany({
    where: {
      OR: [
        { productId: null },
        ...(scope.length ? [{ productId: { in: scope } }] : []),
      ],
    },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ goals });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const name = String(body.name ?? "").trim();
  const metric = String(body.metric ?? "prospects_worked").trim();
  const target = Number(body.target) || 0;
  const period = String(body.period ?? "week") === "day" ? "day" : "week";
  const productId = body.productId ? String(body.productId) : null;
  const sellerId = body.sellerId ? String(body.sellerId) : null;

  if (!name || target <= 0) {
    return NextResponse.json({ error: "name and target required" }, { status: 400 });
  }
  if (!GOAL_METRICS.includes(metric as (typeof GOAL_METRICS)[number])) {
    return NextResponse.json({ error: "invalid metric" }, { status: 400 });
  }

  const scope = await managerProductIds(user);
  if (!assertProductInScope(productId, scope)) {
    return NextResponse.json({ error: "Product out of scope" }, { status: 403 });
  }

  if (sellerId) {
    const seller = await prisma.user.findFirst({
      where: {
        id: sellerId,
        isActive: true,
        role: { in: ["Seller", "SalesMember", "SocialMediaManager"] },
      },
    });
    if (!seller) {
      return NextResponse.json({ error: "Seller not found" }, { status: 404 });
    }
  }

  const goal = await prisma.sellerGoal.create({
    data: {
      name,
      metric,
      target,
      period,
      productId,
      sellerId,
      createdById: user.id,
      isActive: true,
    },
  });
  return NextResponse.json(goal);
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const id = String(body.id ?? "");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const existing = await prisma.sellerGoal.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const scope = await managerProductIds(user);
  if (!assertProductInScope(existing.productId, scope)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const goal = await prisma.sellerGoal.update({
    where: { id },
    data: {
      isActive: typeof body.isActive === "boolean" ? body.isActive : undefined,
      target: body.target != null ? Number(body.target) : undefined,
      name: body.name ? String(body.name) : undefined,
      sellerId:
        body.sellerId === ""
          ? null
          : body.sellerId != null
            ? String(body.sellerId)
            : undefined,
    },
  });
  return NextResponse.json(goal);
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, isManagerRole, isMongoObjectId } from "@/lib/auth";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const year = Number(url.searchParams.get("year")) || new Date().getFullYear();
  const productId = url.searchParams.get("productId");

  const where: Record<string, unknown> = { year };
  if (productId && isMongoObjectId(productId)) {
    where.productId = productId;
    where.scopeType = "product";
  }

  const rows = await prisma.revenueTarget.findMany({
    where,
    include: { product: true },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(rows);
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  try {
    const body = await req.json();
    const periodType = String(body.periodType ?? "annual").toLowerCase();
    const year = Number(body.year) || new Date().getFullYear();
    const amount = Number(body.amount);
    const productId = body.productId ? String(body.productId) : null;

    if (!amount || Number.isNaN(amount)) {
      return NextResponse.json({ error: "amount required" }, { status: 400 });
    }
    if (productId && !isMongoObjectId(productId)) {
      return NextResponse.json({ error: "Invalid productId" }, { status: 400 });
    }

    const row = await prisma.revenueTarget.create({
      data: {
        periodType: ["annual", "quarterly", "monthly"].includes(periodType)
          ? periodType
          : "annual",
        year,
        quarter:
          body.quarter != null && body.quarter !== ""
            ? Number(body.quarter)
            : null,
        month:
          body.month != null && body.month !== "" ? Number(body.month) : null,
        scopeType: productId ? "product" : String(body.scopeType ?? "company"),
        productId,
        amount,
        currency: String(body.currency ?? "INR").trim() || "INR",
      },
      include: { product: true },
    });
    return NextResponse.json(row);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Could not create target" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  try {
    const body = await req.json();
    const id = String(body.id ?? "");
    if (!isMongoObjectId(id)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }
    const row = await prisma.revenueTarget.update({
      where: { id },
      data: {
        amount: body.amount != null ? Number(body.amount) : undefined,
        currency: body.currency != null ? String(body.currency) : undefined,
        periodType: body.periodType != null ? String(body.periodType) : undefined,
        quarter:
          body.quarter !== undefined
            ? body.quarter === "" || body.quarter == null
              ? null
              : Number(body.quarter)
            : undefined,
        month:
          body.month !== undefined
            ? body.month === "" || body.month == null
              ? null
              : Number(body.month)
            : undefined,
      },
      include: { product: true },
    });
    return NextResponse.json(row);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Could not update target" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (!id || !isMongoObjectId(id)) {
    return NextResponse.json({ error: "id required" }, { status: 400 });
  }
  await prisma.revenueTarget.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

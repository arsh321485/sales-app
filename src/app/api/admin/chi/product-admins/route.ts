import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, isMongoObjectId } from "@/lib/auth";
import { isSuperAdminRole } from "@/lib/customerchi";

async function superOnly() {
  const user = await getSessionUser();
  if (!user || !isSuperAdminRole(user.role)) return null;
  return user;
}

/** Assign (or change coverage for) a product admin on a product. */
export async function POST(req: Request) {
  const actor = await superOnly();
  if (!actor) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const userId = String(body.userId ?? "");
  const productId = String(body.productId ?? "");
  const coverage = body.coverage === "backup" ? "backup" : "lead";
  if (!isMongoObjectId(userId) || !isMongoObjectId(productId)) {
    return NextResponse.json({ error: "userId and productId required" }, { status: 400 });
  }
  const admin = await prisma.user.findUnique({ where: { id: userId } });
  if (!admin || !["ProductAdmin", "SalesManager"].includes(admin.role)) {
    return NextResponse.json({ error: "User is not a product admin" }, { status: 400 });
  }

  const row = await prisma.productAdminAssignment.upsert({
    where: { userId_productId: { userId, productId } },
    create: { userId, productId, coverage },
    update: { coverage },
  });
  await prisma.auditLog.create({
    data: {
      actorId: actor.id,
      action: "product_admin_assigned",
      entityType: "product",
      entityId: productId,
      detail: `${admin.email} (${coverage})`,
    },
  });
  return NextResponse.json(row);
}

export async function DELETE(req: Request) {
  const actor = await superOnly();
  if (!actor) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const url = new URL(req.url);
  const userId = url.searchParams.get("userId") ?? "";
  const productId = url.searchParams.get("productId") ?? "";
  if (!isMongoObjectId(userId) || !isMongoObjectId(productId)) {
    return NextResponse.json({ error: "userId and productId required" }, { status: 400 });
  }
  await prisma.productAdminAssignment.deleteMany({ where: { userId, productId } });
  await prisma.auditLog.create({
    data: {
      actorId: actor.id,
      action: "product_admin_unassigned",
      entityType: "product",
      entityId: productId,
      detail: userId,
    },
  });
  return NextResponse.json({ ok: true });
}

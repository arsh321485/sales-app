import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, isManagerRole } from "@/lib/auth";
import {
  assertProductInScope,
  managerProductIds,
} from "@/lib/admin-scope";
import { localDayKey } from "@/lib/customerchi";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const url = new URL(req.url);
  const sellerId = url.searchParams.get("sellerId");
  const day = url.searchParams.get("day") || localDayKey();
  if (!sellerId) {
    return NextResponse.json({ error: "sellerId required" }, { status: 400 });
  }

  const tasks = await prisma.sellerDayTask.findMany({
    where: { sellerId, day, status: { not: "cancelled" } },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return NextResponse.json({ day, tasks });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const sellerId = String(body.sellerId ?? "");
  const title = String(body.title ?? "").trim();
  const day = String(body.day ?? localDayKey()).trim();
  if (!sellerId || !title || !/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    return NextResponse.json(
      { error: "sellerId, title, and day (YYYY-MM-DD) required" },
      { status: 400 },
    );
  }

  const scope = await managerProductIds(user);
  const productId = body.productId ? String(body.productId) : null;
  if (!assertProductInScope(productId, scope)) {
    return NextResponse.json({ error: "Product out of scope" }, { status: 403 });
  }

  if (body.leadId) {
    const lead = await prisma.lead.findFirst({
      where: {
        id: String(body.leadId),
        isDeleted: false,
        ...(scope.length ? { productId: { in: scope } } : {}),
      },
    });
    if (!lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }
    if (lead.ownerId !== sellerId) {
      await prisma.lead.update({
        where: { id: lead.id },
        data: { ownerId: sellerId },
      });
    }
  }

  const maxSort = await prisma.sellerDayTask.aggregate({
    where: { sellerId, day },
    _max: { sortOrder: true },
  });

  const task = await prisma.sellerDayTask.create({
    data: {
      sellerId,
      day,
      title,
      step: body.step ? String(body.step) : null,
      metric: body.metric ? String(body.metric) : null,
      target: Math.max(1, Number(body.target) || 1),
      leadId: body.leadId ? String(body.leadId) : null,
      productId,
      notes: body.notes ? String(body.notes) : null,
      sortOrder: (maxSort._max.sortOrder ?? 0) + 1,
      createdById: user.id,
      status: "open",
    },
  });
  return NextResponse.json(task);
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const id = String(body.id ?? "");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const existing = await prisma.sellerDayTask.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const status = body.status ? String(body.status) : undefined;
  const task = await prisma.sellerDayTask.update({
    where: { id },
    data: {
      title: body.title != null ? String(body.title).trim() : undefined,
      status,
      target: body.target != null ? Math.max(1, Number(body.target)) : undefined,
      notes: body.notes != null ? String(body.notes) : undefined,
      sortOrder: body.sortOrder != null ? Number(body.sortOrder) : undefined,
      completedAt:
        status === "done"
          ? new Date()
          : status === "open"
            ? null
            : undefined,
    },
  });
  return NextResponse.json(task);
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  await prisma.sellerDayTask.update({
    where: { id },
    data: { status: "cancelled" },
  });
  return NextResponse.json({ ok: true });
}

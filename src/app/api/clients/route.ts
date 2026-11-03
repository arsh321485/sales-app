import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  getSessionUser,
  isManagerRole,
  isMongoObjectId,
} from "@/lib/auth";
import { canViewAllLeads } from "@/lib/constants";

function str(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  return s || null;
}

function parseDate(v: unknown): Date | null {
  if (v == null || v === "") return null;
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const productId = url.searchParams.get("productId");
  const status = url.searchParams.get("status");

  const where: Record<string, unknown> = { isDeleted: false };
  if (productId && isMongoObjectId(productId)) where.productId = productId;
  if (status) where.status = status;
  if (!canViewAllLeads(user.role)) where.ownerId = user.id;

  const rows = await prisma.client.findMany({
    where,
    include: {
      organization: true,
      product: true,
    },
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json(rows);
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const organizationId = String(body.organizationId ?? "");
    if (!isMongoObjectId(organizationId)) {
      return NextResponse.json({ error: "organizationId required" }, { status: 400 });
    }

    const org = await prisma.organization.findFirst({
      where: { id: organizationId, isDeleted: false },
    });
    if (!org) return NextResponse.json({ error: "Organization not found" }, { status: 404 });

    let ownerId = str(body.ownerId) || user.id;
    if (!isManagerRole(user.role)) ownerId = user.id;
    if (!isMongoObjectId(ownerId)) ownerId = user.id;

    const productId = str(body.productId);
    if (productId && !isMongoObjectId(productId)) {
      return NextResponse.json({ error: "Invalid productId" }, { status: 400 });
    }

    const leadId = str(body.leadId);
    if (leadId && isMongoObjectId(leadId)) {
      const existing = await prisma.client.findFirst({
        where: { leadId, isDeleted: false },
      });
      if (existing) {
        return NextResponse.json(
          { error: "Client already exists for this lead", id: existing.id },
          { status: 409 },
        );
      }
    }

    const row = await prisma.client.create({
      data: {
        organizationId,
        productId: productId && isMongoObjectId(productId) ? productId : null,
        leadId: leadId && isMongoObjectId(leadId) ? leadId : null,
        ownerId,
        status: str(body.status) || "Active",
        engagementStage: str(body.engagementStage) || "Engaged",
        contacted: body.contacted === true,
        lastContactedAt: parseDate(body.lastContactedAt),
        nextFollowUpAt: parseDate(body.nextFollowUpAt),
        contractValue:
          body.contractValue != null && body.contractValue !== ""
            ? Number(body.contractValue)
            : null,
        currency: str(body.currency) || "INR",
        notes: str(body.notes),
      },
      include: { organization: true, product: true },
    });
    return NextResponse.json(row);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Could not create client" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const id = String(body.id ?? "");
    if (!isMongoObjectId(id)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    const existing = await prisma.client.findFirst({ where: { id, isDeleted: false } });
    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (!canViewAllLeads(user.role) && existing.ownerId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const productId = body.productId !== undefined ? str(body.productId) : undefined;

    const row = await prisma.client.update({
      where: { id },
      data: {
        status: body.status != null ? str(body.status) ?? undefined : undefined,
        engagementStage:
          body.engagementStage !== undefined ? str(body.engagementStage) : undefined,
        contacted: body.contacted != null ? Boolean(body.contacted) : undefined,
        lastContactedAt:
          body.lastContactedAt !== undefined
            ? parseDate(body.lastContactedAt)
            : undefined,
        nextFollowUpAt:
          body.nextFollowUpAt !== undefined
            ? parseDate(body.nextFollowUpAt)
            : undefined,
        contractValue:
          body.contractValue !== undefined
            ? body.contractValue === "" || body.contractValue == null
              ? null
              : Number(body.contractValue)
            : undefined,
        currency: body.currency != null ? str(body.currency) ?? undefined : undefined,
        notes: body.notes !== undefined ? str(body.notes) : undefined,
        productId:
          productId !== undefined
            ? productId && isMongoObjectId(productId)
              ? productId
              : null
            : undefined,
        ownerId:
          isManagerRole(user.role) && body.ownerId != null && isMongoObjectId(String(body.ownerId))
            ? String(body.ownerId)
            : undefined,
      },
      include: { organization: true, product: true },
    });
    return NextResponse.json(row);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Could not update client" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (!id || !isMongoObjectId(id)) {
    return NextResponse.json({ error: "id required" }, { status: 400 });
  }
  const existing = await prisma.client.findFirst({ where: { id, isDeleted: false } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!canViewAllLeads(user.role) && existing.ownerId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  await prisma.client.update({ where: { id }, data: { isDeleted: true } });
  return NextResponse.json({ ok: true });
}

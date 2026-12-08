import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { isSuperAdminRole } from "@/lib/customerchi";
import {
  canonicalizeLinkedInUrl,
  canTransition,
  isLinkedInStatus,
} from "@/lib/linkedin";

async function requireSuper() {
  const user = await getSessionUser();
  if (!user || !isSuperAdminRole(user.role)) return null;
  return user;
}

export async function GET(req: Request) {
  if (!(await requireSuper())) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const sp = new URL(req.url).searchParams;
  const productId = sp.get("productId") || undefined;
  const status = sp.get("status") || undefined;
  const q = sp.get("q")?.trim() || undefined;
  const assignedToId = sp.get("assignedToId") || undefined;
  const take = Math.min(200, Math.max(1, Number(sp.get("take") || 100)));

  const leads = await prisma.linkedInLead.findMany({
    where: {
      isDeleted: false,
      ...(productId ? { productId } : {}),
      ...(status ? { connectionStatus: status } : {}),
      ...(assignedToId ? { assignedToId } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { company: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
              { linkedinUrl: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: {
      product: { select: { id: true, code: true, name: true, slug: true } },
      assignedTo: { select: { id: true, name: true, email: true } },
      researchedBy: { select: { id: true, name: true } },
    },
    orderBy: { updatedAt: "desc" },
    take,
  });
  return NextResponse.json({ leads });
}

export async function POST(req: Request) {
  const user = await requireSuper();
  if (!user) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const name = String(body.name ?? "").trim();
  const productId = String(body.productId ?? "");
  const url = canonicalizeLinkedInUrl(String(body.linkedinUrl ?? ""));
  if (!name || !productId || !url) {
    return NextResponse.json(
      { error: "name, productId and a valid LinkedIn profile URL are required" },
      { status: 400 },
    );
  }

  const dup = await prisma.linkedInLead.findFirst({
    where: { productId, linkedinUrl: url, isDeleted: false },
  });
  if (dup) {
    return NextResponse.json(
      { error: "This LinkedIn profile already exists for this product", leadId: dup.id },
      { status: 409 },
    );
  }

  const lead = await prisma.linkedInLead.create({
    data: {
      name,
      productId,
      linkedinUrl: url,
      designation: body.designation ? String(body.designation).trim() : null,
      normalizedTitle: body.normalizedTitle
        ? String(body.normalizedTitle).trim()
        : body.designation
          ? String(body.designation).trim()
          : null,
      company: body.company ? String(body.company).trim() : null,
      industry: body.industry ? String(body.industry).trim() : null,
      country: body.country ? String(body.country).trim() : null,
      city: body.city ? String(body.city).trim() : null,
      email: body.email ? String(body.email).trim() : null,
      phone: body.phone ? String(body.phone).trim() : null,
      notes: body.notes ? String(body.notes).trim() : null,
      assignedToId: body.assignedToId ? String(body.assignedToId) : null,
      researchedById: user.id,
      source: "manual",
      connectionStatus: "not_contacted",
    },
  });

  await prisma.linkedInStatusHistory.create({
    data: {
      leadId: lead.id,
      fromStatus: null,
      toStatus: "not_contacted",
      changedById: user.id,
      source: "manual",
      note: "Created",
    },
  });

  return NextResponse.json({ lead });
}

export async function PATCH(req: Request) {
  const user = await requireSuper();
  if (!user) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const id = String(body.id ?? "");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const existing = await prisma.linkedInLead.findUnique({ where: { id } });
  if (!existing || existing.isDeleted) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Soft delete
  if (body.isDeleted === true) {
    const lead = await prisma.linkedInLead.update({
      where: { id },
      data: { isDeleted: true },
    });
    return NextResponse.json({ lead });
  }

  // Status change
  if (body.connectionStatus != null) {
    const to = String(body.connectionStatus);
    if (!isLinkedInStatus(to)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }
    if (!canTransition(existing.connectionStatus, to, true)) {
      return NextResponse.json(
        { error: `Cannot change from ${existing.connectionStatus} to ${to}` },
        { status: 400 },
      );
    }
    const data: {
      connectionStatus: string;
      requestSentAt?: Date;
      approvedAt?: Date | null;
    } = { connectionStatus: to };
    if (to === "request_sent" && !existing.requestSentAt) {
      data.requestSentAt = new Date();
    }
    if (to === "approved") {
      data.approvedAt = new Date();
    }
    if (to === "not_contacted") {
      data.approvedAt = null;
    }

    const lead = await prisma.linkedInLead.update({
      where: { id },
      data,
    });
    await prisma.linkedInStatusHistory.create({
      data: {
        leadId: id,
        fromStatus: existing.connectionStatus,
        toStatus: to,
        changedById: user.id,
        source: "manual",
        note: body.note ? String(body.note).trim() : null,
      },
    });
    return NextResponse.json({ lead });
  }

  // Field updates
  const data: Record<string, unknown> = {};
  if (body.name != null) data.name = String(body.name).trim();
  if (body.designation !== undefined)
    data.designation = body.designation ? String(body.designation).trim() : null;
  if (body.company !== undefined)
    data.company = body.company ? String(body.company).trim() : null;
  if (body.industry !== undefined)
    data.industry = body.industry ? String(body.industry).trim() : null;
  if (body.country !== undefined)
    data.country = body.country ? String(body.country).trim() : null;
  if (body.city !== undefined)
    data.city = body.city ? String(body.city).trim() : null;
  if (body.email !== undefined)
    data.email = body.email ? String(body.email).trim() : null;
  if (body.phone !== undefined)
    data.phone = body.phone ? String(body.phone).trim() : null;
  if (body.notes !== undefined)
    data.notes = body.notes ? String(body.notes).trim() : null;
  if (body.assignedToId !== undefined) {
    data.assignedToId = body.assignedToId ? String(body.assignedToId) : null;
  }
  if (body.linkedinUrl != null) {
    const url = canonicalizeLinkedInUrl(String(body.linkedinUrl));
    if (!url) {
      return NextResponse.json(
        { error: "Invalid LinkedIn profile URL" },
        { status: 400 },
      );
    }
    data.linkedinUrl = url;
  }

  const lead = await prisma.linkedInLead.update({ where: { id }, data });
  return NextResponse.json({ lead });
}

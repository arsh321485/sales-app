import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, isMongoObjectId } from "@/lib/auth";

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
  const organizationId = url.searchParams.get("organizationId");
  if (!organizationId || !isMongoObjectId(organizationId)) {
    return NextResponse.json({ error: "organizationId required" }, { status: 400 });
  }
  const rows = await prisma.organizationCertification.findMany({
    where: { organizationId },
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
    const name = str(body.name);
    if (!isMongoObjectId(organizationId) || !name) {
      return NextResponse.json(
        { error: "organizationId and name required" },
        { status: 400 },
      );
    }
    const org = await prisma.organization.findFirst({
      where: { id: organizationId, isDeleted: false },
    });
    if (!org) return NextResponse.json({ error: "Organization not found" }, { status: 404 });

    const row = await prisma.organizationCertification.create({
      data: {
        organizationId,
        name,
        standard: str(body.standard),
        certificationBody: str(body.certificationBody),
        accreditationBody: str(body.accreditationBody),
        issueDate: parseDate(body.issueDate),
        expiryDate: parseDate(body.expiryDate),
        status: str(body.status) || "Unknown",
        scope: str(body.scope),
        certificateNumber: str(body.certificateNumber),
        sourceUrl: str(body.sourceUrl),
        verificationStatus: str(body.verificationStatus) || "Human",
        notes: str(body.notes),
      },
    });
    return NextResponse.json(row);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Could not create certification" }, { status: 500 });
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
    const row = await prisma.organizationCertification.update({
      where: { id },
      data: {
        name: body.name != null ? str(body.name) ?? undefined : undefined,
        standard: body.standard !== undefined ? str(body.standard) : undefined,
        certificationBody:
          body.certificationBody !== undefined ? str(body.certificationBody) : undefined,
        accreditationBody:
          body.accreditationBody !== undefined ? str(body.accreditationBody) : undefined,
        issueDate:
          body.issueDate !== undefined ? parseDate(body.issueDate) : undefined,
        expiryDate:
          body.expiryDate !== undefined ? parseDate(body.expiryDate) : undefined,
        status: body.status != null ? str(body.status) ?? undefined : undefined,
        scope: body.scope !== undefined ? str(body.scope) : undefined,
        certificateNumber:
          body.certificateNumber !== undefined ? str(body.certificateNumber) : undefined,
        sourceUrl: body.sourceUrl !== undefined ? str(body.sourceUrl) : undefined,
        verificationStatus:
          body.verificationStatus != null
            ? str(body.verificationStatus) ?? undefined
            : undefined,
        notes: body.notes !== undefined ? str(body.notes) : undefined,
      },
    });
    return NextResponse.json(row);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Could not update certification" }, { status: 500 });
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
  await prisma.organizationCertification.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

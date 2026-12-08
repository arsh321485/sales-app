import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { isSuperAdminRole } from "@/lib/customerchi";
import { canonicalizeLinkedInUrl } from "@/lib/linkedin";

type ApproveRow = {
  name: string;
  designation?: string | null;
  normalizedTitle?: string | null;
  company?: string | null;
  industry?: string | null;
  country?: string | null;
  city?: string | null;
  linkedinUrl?: string | null;
  email?: string | null;
  phone?: string | null;
  notes?: string | null;
  relevanceScore?: number | null;
  relevanceReason?: string | null;
  assignedToId?: string | null;
};

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !isSuperAdminRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const productId = String(body.productId ?? "");
  const batchId = body.batchId ? String(body.batchId) : null;
  const rows = Array.isArray(body.people) ? (body.people as ApproveRow[]) : [];
  const discardedCount = Number(body.discardedCount) || 0;

  if (!productId || !rows.length) {
    return NextResponse.json(
      { error: "productId and people[] required" },
      { status: 400 },
    );
  }

  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const created: string[] = [];
  const skipped: Array<{ name: string; reason: string }> = [];

  for (const row of rows) {
    const name = String(row.name ?? "").trim();
    const url = canonicalizeLinkedInUrl(String(row.linkedinUrl ?? ""));
    if (!name || !url) {
      skipped.push({
        name: name || "(no name)",
        reason: "Name and LinkedIn URL required to approve",
      });
      continue;
    }
    const dup = await prisma.linkedInLead.findFirst({
      where: { productId, linkedinUrl: url, isDeleted: false },
    });
    if (dup) {
      skipped.push({ name, reason: "Already in database for this product" });
      continue;
    }

    const lead = await prisma.linkedInLead.create({
      data: {
        productId,
        name,
        linkedinUrl: url,
        designation: row.designation?.trim() || null,
        normalizedTitle:
          row.normalizedTitle?.trim() || row.designation?.trim() || null,
        company: row.company?.trim() || null,
        industry: row.industry?.trim() || null,
        country: row.country?.trim() || null,
        city: row.city?.trim() || null,
        email: row.email?.trim() || null,
        phone: row.phone?.trim() || null,
        notes: row.notes?.trim() || null,
        relevanceScore:
          row.relevanceScore != null ? Number(row.relevanceScore) : null,
        relevanceReason: row.relevanceReason?.trim() || null,
        assignedToId: row.assignedToId || null,
        researchedById: user.id,
        batchId,
        source: "gpt_review",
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
        note: "Approved from research",
      },
    });
    created.push(lead.id);
  }

  if (batchId) {
    await prisma.linkedInResearchBatch
      .update({
        where: { id: batchId },
        data: {
          status: "approved",
          approvedCount: created.length,
          discardedCount,
        },
      })
      .catch(() => null);
  }

  return NextResponse.json({
    created: created.length,
    skipped,
    leadIds: created,
  });
}

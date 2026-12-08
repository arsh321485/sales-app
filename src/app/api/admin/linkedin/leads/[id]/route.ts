import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { isSuperAdminRole } from "@/lib/customerchi";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user || !isSuperAdminRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await params;
  const lead = await prisma.linkedInLead.findUnique({
    where: { id },
    include: {
      product: { select: { id: true, code: true, name: true, slug: true } },
      assignedTo: { select: { id: true, name: true, email: true } },
      researchedBy: { select: { id: true, name: true, email: true } },
      history: { orderBy: { createdAt: "desc" }, take: 50 },
    },
  });
  if (!lead || lead.isDeleted) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const changerIds = [
    ...new Set(lead.history.map((h) => h.changedById).filter(Boolean)),
  ] as string[];
  const changers = changerIds.length
    ? await prisma.user.findMany({
        where: { id: { in: changerIds } },
        select: { id: true, name: true },
      })
    : [];
  const nameById = Object.fromEntries(changers.map((c) => [c.id, c.name]));

  return NextResponse.json({
    lead: {
      ...lead,
      history: lead.history.map((h) => ({
        ...h,
        changedByName: h.changedById ? nameById[h.changedById] ?? null : null,
      })),
    },
  });
}

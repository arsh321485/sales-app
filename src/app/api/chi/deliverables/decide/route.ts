import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, isManagerRole, isMongoObjectId } from "@/lib/auth";
import { notify } from "@/lib/leads";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const id = String(body.id ?? "");
  const decision = String(body.decision ?? "");
  if (!isMongoObjectId(id) || !["approved", "rejected"].includes(decision)) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const row = await prisma.deliverable.findUnique({
    where: { id },
    include: { seller: { select: { kyuStatus: true } } },
  });
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });

  let status = decision;
  if (decision === "approved" && row.seller.kyuStatus !== "verified") {
    status = "on_hold_kyu";
  }

  const updated = await prisma.deliverable.update({
    where: { id },
    data: {
      status,
      decidedById: user.id,
      decidedAt: new Date(),
      adminNote: body.note ? String(body.note) : null,
    },
  });

  await notify({
    userId: row.sellerId,
    eventType: "Payout",
    title: `Deliverable ${decision}`,
    body: `${row.type.replace(/_/g, " ")} · $${row.amountUsd}`,
    priority: "High",
  });

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: `deliverable_${decision}`,
      entityType: "deliverable",
      entityId: id,
    },
  });

  return NextResponse.json(updated);
}

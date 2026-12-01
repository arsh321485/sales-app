import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, isManagerRole, isMongoObjectId } from "@/lib/auth";
import { createAndRunPayoutBatch, markBatchPaid } from "@/lib/integrations/payouts";

export async function GET() {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const batches = await prisma.payoutBatch.findMany({
    orderBy: { createdAt: "desc" },
    take: 40,
  });
  const pending = await prisma.deliverable.aggregate({
    where: { status: "approved" },
    _sum: { amountUsd: true },
    _count: true,
  });
  return NextResponse.json({
    batches,
    pendingAmount: pending._sum.amountUsd ?? 0,
    pendingCount: pending._count,
  });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  const action = String(body.action ?? "run");

  if (action === "mark_paid") {
    const id = String(body.batchId ?? "");
    if (!isMongoObjectId(id)) {
      return NextResponse.json({ error: "batchId required" }, { status: 400 });
    }
    const batch = await markBatchPaid(id, body.providerRef ? String(body.providerRef) : undefined);
    return NextResponse.json({ ok: true, batch });
  }

  const result = await createAndRunPayoutBatch({
    createdById: user.id,
    label: body.label ? String(body.label) : undefined,
    deliverableIds: Array.isArray(body.deliverableIds)
      ? body.deliverableIds.map(String)
      : undefined,
  });
  return NextResponse.json({ ok: !result.error || result.status !== "failed", ...result });
}

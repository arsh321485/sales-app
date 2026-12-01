import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, isMongoObjectId } from "@/lib/auth";
import { CYCLE_STEPS, RATE_CARD_USD } from "@/lib/customerchi";
import { logActivity } from "@/lib/leads";

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  if (!isMongoObjectId(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const lead = await prisma.lead.findFirst({
    where: { id, isDeleted: false, ownerId: user.id },
    include: { product: true },
  });
  if (!lead) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const cycleStep = String(body.cycleStep ?? "");
  const note = String(body.note ?? "").trim();
  const step = CYCLE_STEPS.find((s) => s.id === cycleStep);
  if (!step) {
    return NextResponse.json({ error: "Invalid step" }, { status: 400 });
  }

  await prisma.lead.update({
    where: { id },
    data: {
      cycleStep,
      nextPhase: step.label,
      ...(cycleStep === "4_proposal"
        ? { workList: "Client", clientLifecycle: "Onboarding", salesStage: "Won" }
        : {}),
    },
  });

  await logActivity({
    leadId: id,
    userId: user.id,
    activityType: "StageChange",
    title: `Moved to ${step.label}`,
    detail: note || undefined,
  });

  let deliverable = null;
  if (step.paid && "deliverable" in step && step.deliverable) {
    const type = step.deliverable;
    const amount =
      type === "discovery_call"
        ? lead.product.discoveryRateUsd
        : type === "demo"
          ? lead.product.demoRateUsd
          : type === "signup"
            ? lead.product.signupRateUsd
            : RATE_CARD_USD[type as keyof typeof RATE_CARD_USD] ?? 0;

    const kyuHold = user.kyuStatus !== "verified";
    deliverable = await prisma.deliverable.create({
      data: {
        sellerId: user.id,
        productId: lead.productId,
        leadId: lead.id,
        type,
        amountUsd: amount,
        status: kyuHold ? "on_hold_kyu" : "in_review",
      },
    });
  }

  return NextResponse.json({
    ok: true,
    message: deliverable
      ? `Step saved. Deliverable $${deliverable.amountUsd} → ${deliverable.status}`
      : "Step saved",
    deliverable,
  });
}

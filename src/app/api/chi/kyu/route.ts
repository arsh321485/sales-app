import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { startKyuVerification } from "@/lib/integrations/kyu";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const bankAccountName = String(body.bankAccountName ?? "").trim() || null;
  const bankIban = String(body.bankIban ?? "").trim() || null;
  const kyuIdDocUrl = String(body.kyuIdDocUrl ?? "").trim() || null;
  const kyuAddressDocUrl = String(body.kyuAddressDocUrl ?? "").trim() || null;
  const kyuBankLetterUrl = String(body.kyuBankLetterUrl ?? "").trim() || null;

  const started = await startKyuVerification({
    userId: user.id,
    email: user.email,
    name: user.name,
  });

  if (!started.ok) {
    return NextResponse.json({ error: started.error }, { status: 502 });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      bankAccountName,
      bankIban,
      kyuIdDocUrl,
      kyuAddressDocUrl,
      kyuBankLetterUrl,
      kyuProvider: started.provider,
      kyuExternalId: started.externalId,
      kyuStatus: started.status,
      stripeConnectId: body.stripeConnectId
        ? String(body.stripeConnectId).trim()
        : undefined,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "kyu_submitted",
      entityType: "user",
      entityId: user.id,
      detail: `${started.provider}:${started.externalId}`,
    },
  });

  return NextResponse.json({
    ok: true,
    provider: started.provider,
    externalId: started.externalId,
    hostedUrl: started.hostedUrl,
    status: started.status,
  });
}

/** Admin decide (manual KYU) */
export async function PATCH(req: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { isManagerRole } = await import("@/lib/auth");
  if (!isManagerRole(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const userId = String(body.userId ?? "");
  const status = String(body.status ?? "");
  if (!userId || !["verified", "action_needed", "under_review", "rejected"].includes(status)) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const mapped = status === "rejected" ? "action_needed" : status;
  await prisma.user.update({
    where: { id: userId },
    data: {
      kyuStatus: mapped,
      kyuVerifiedAt: mapped === "verified" ? new Date() : null,
    },
  });

  if (mapped === "verified") {
    await prisma.deliverable.updateMany({
      where: { sellerId: userId, status: "on_hold_kyu" },
      data: { status: "approved" },
    });
  }

  await prisma.auditLog.create({
    data: {
      actorId: session.id,
      action: `kyu_${mapped}`,
      entityType: "user",
      entityId: userId,
    },
  });

  return NextResponse.json({ ok: true, status: mapped });
}

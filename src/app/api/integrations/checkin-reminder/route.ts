import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, isManagerRole } from "@/lib/auth";
import { localDayKey } from "@/lib/customerchi";
import { notify } from "@/lib/leads";

function isCronRequest(req: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  return Boolean(
    cronSecret && req.headers.get("authorization") === `Bearer ${cronSecret}`,
  );
}

/** Notify certified sellers who have not checked in yet today. */
async function run(req: Request) {
  if (!isCronRequest(req)) {
    const user = await getSessionUser();
    if (!user || !isManagerRole(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const day = localDayKey();
  const [sellers, checked] = await Promise.all([
    prisma.user.findMany({
      where: {
        isActive: true,
        role: { in: ["Seller", "SalesMember"] },
        certifications: { some: { status: "certified" } },
      },
      select: { id: true },
    }),
    prisma.checkIn.findMany({ where: { day }, select: { userId: true } }),
  ]);
  const done = new Set(checked.map((c) => c.userId));
  const pending = sellers.filter((s) => !done.has(s.id));

  for (const s of pending) {
    await notify({
      userId: s.id,
      eventType: "CheckIn",
      title: "Check in to start your day",
      body: "Check in on customerchi to unlock today’s plan.",
      priority: "Medium",
    });
  }
  await prisma.auditLog.create({
    data: {
      action: "checkin_reminder_sent",
      detail: `reminded=${pending.length} of ${sellers.length}`,
    },
  });
  return NextResponse.json({ ok: true, reminded: pending.length, total: sellers.length });
}

export async function POST(req: Request) {
  return run(req);
}

export async function GET(req: Request) {
  if (!isCronRequest(req)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return run(req);
}

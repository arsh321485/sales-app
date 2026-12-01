import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { localDayKey } from "@/lib/customerchi";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const day = localDayKey();
  let body: { action?: string } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  if (body.action === "checkout") {
    const row = await prisma.checkIn.findUnique({
      where: { userId_day: { userId: user.id, day } },
    });
    if (!row) {
      return NextResponse.json({ error: "Not checked in today" }, { status: 400 });
    }
    const checkedOutAt = new Date();
    const hours =
      (checkedOutAt.getTime() - row.checkedInAt.getTime()) / (1000 * 60 * 60);
    await prisma.checkIn.update({
      where: { id: row.id },
      data: { checkedOutAt, hoursWorked: Math.round(hours * 100) / 100 },
    });
    await prisma.user.update({
      where: { id: user.id },
      data: { lastCheckOutAt: checkedOutAt },
    });
    return NextResponse.json({ ok: true, hoursWorked: hours });
  }

  const existing = await prisma.checkIn.findUnique({
    where: { userId_day: { userId: user.id, day } },
  });
  if (existing) {
    return NextResponse.json({ ok: true, already: true, checkIn: existing });
  }

  const checkIn = await prisma.checkIn.create({
    data: { userId: user.id, day },
  });
  await prisma.user.update({
    where: { id: user.id },
    data: { lastCheckInAt: checkIn.checkedInAt },
  });

  return NextResponse.json({ ok: true, checkIn });
}

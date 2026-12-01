import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { isSellerRole, localDayKey } from "@/lib/customerchi";

/** Seller marks their own day task done / reopen. */
export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user || !isSellerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const id = String(body.id ?? "");
  const status = String(body.status ?? "");
  if (!id || !["open", "done"].includes(status)) {
    return NextResponse.json({ error: "id and status required" }, { status: 400 });
  }
  const existing = await prisma.sellerDayTask.findFirst({
    where: { id, sellerId: user.id, day: body.day ? String(body.day) : localDayKey() },
  });
  if (!existing) {
    // allow any day owned by seller
    const row = await prisma.sellerDayTask.findFirst({
      where: { id, sellerId: user.id },
    });
    if (!row) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const task = await prisma.sellerDayTask.update({
      where: { id },
      data: {
        status,
        completedAt: status === "done" ? new Date() : null,
      },
    });
    return NextResponse.json(task);
  }
  const task = await prisma.sellerDayTask.update({
    where: { id },
    data: {
      status,
      completedAt: status === "done" ? new Date() : null,
    },
  });
  return NextResponse.json(task);
}

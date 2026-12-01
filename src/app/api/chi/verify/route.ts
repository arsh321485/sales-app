import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const code = String(body.code ?? "").trim();
  if (!code) return NextResponse.json({ error: "Code required" }, { status: 400 });

  const user = await prisma.user.findUnique({ where: { id: session.id } });
  if (!user) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (body.resend === true) {
    const newCode = String(Math.floor(100000 + Math.random() * 900000));
    await prisma.user.update({
      where: { id: user.id },
      data: {
        verificationCode: newCode,
        verificationExpires: new Date(Date.now() + 10 * 60 * 1000),
      },
    });
    return NextResponse.json({
      ok: true,
      resent: true,
      devCode: process.env.NODE_ENV === "production" ? undefined : newCode,
    });
  }

  if (
    !user.verificationCode ||
    user.verificationCode !== code ||
    (user.verificationExpires && user.verificationExpires < new Date())
  ) {
    return NextResponse.json({ error: "Invalid or expired code" }, { status: 400 });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      emailVerified: true,
      verificationCode: null,
      verificationExpires: null,
    },
  });

  return NextResponse.json({ ok: true });
}

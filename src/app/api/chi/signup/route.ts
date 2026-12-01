import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword, setSessionCookie } from "@/lib/auth";

function str(v: unknown) {
  return String(v ?? "").trim();
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = str(body.name);
    const email = str(body.email).toLowerCase();
    const phone = str(body.phone) || null;
    const country = str(body.country) || null;
    const password = String(body.password ?? "");
    const verifyChannel = str(body.verifyChannel) === "sms" ? "sms" : "email";

    if (!name || !email || password.length < 8) {
      return NextResponse.json(
        { error: "Name, email and password (8+ chars) required" },
        { status: 400 },
      );
    }
    if (verifyChannel === "sms" && !phone) {
      return NextResponse.json(
        { error: "Mobile number required for SMS verification" },
        { status: 400 },
      );
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "Email already registered — sign in instead", code: "exists" },
        { status: 409 },
      );
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    const user = await prisma.user.create({
      data: {
        name,
        email,
        phone,
        country,
        passwordHash: await hashPassword(password),
        role: "Seller",
        emailVerified: false,
        verificationCode: code,
        verificationExpires: new Date(Date.now() + 10 * 60 * 1000),
        kyuStatus: "not_started",
      },
    });

    // Dev: surface code in response until SMTP wired (cPanel)
    await setSessionCookie(user.id);

    return NextResponse.json({
      id: user.id,
      needsVerify: true,
      // Remove in production when email send is live:
      devCode: process.env.NODE_ENV === "production" ? undefined : code,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Could not create account" }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, isManagerRole } from "@/lib/auth";

export async function GET() {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const campaigns = await prisma.campaign.findMany({
    include: { product: true },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ campaigns });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const name = String(body.name ?? "").trim();
  const productId = String(body.productId ?? "");
  if (!name || !productId) {
    return NextResponse.json({ error: "name and productId required" }, { status: 400 });
  }
  const campaign = await prisma.campaign.create({
    data: {
      name,
      productId,
      status: String(body.status ?? "Active"),
      goalJson: body.goalJson ? JSON.stringify(body.goalJson) : null,
      startsAt: body.startsAt ? new Date(String(body.startsAt)) : null,
      endsAt: body.endsAt ? new Date(String(body.endsAt)) : null,
    },
  });
  return NextResponse.json(campaign);
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const id = String(body.id ?? "");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  const campaign = await prisma.campaign.update({
    where: { id },
    data: {
      status: body.status ? String(body.status) : undefined,
      name: body.name ? String(body.name) : undefined,
      goalJson:
        body.goalJson !== undefined
          ? JSON.stringify(body.goalJson)
          : undefined,
    },
  });
  return NextResponse.json(campaign);
}

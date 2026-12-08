import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { isSuperAdminRole } from "@/lib/customerchi";
import { FILTER_KINDS } from "@/lib/linkedin";

async function requireSuper() {
  const user = await getSessionUser();
  if (!user || !isSuperAdminRole(user.role)) {
    return null;
  }
  return user;
}

export async function GET(req: Request) {
  if (!(await requireSuper())) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const productId = new URL(req.url).searchParams.get("productId");
  const filters = await prisma.productResearchFilter.findMany({
    where: productId ? { productId } : undefined,
    orderBy: [{ kind: "asc" }, { value: "asc" }],
  });
  return NextResponse.json({ filters });
}

export async function POST(req: Request) {
  if (!(await requireSuper())) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const productId = String(body.productId ?? "");
  const kind = String(body.kind ?? "");
  const value = String(body.value ?? "").trim();
  if (!productId || !value) {
    return NextResponse.json(
      { error: "productId and value required" },
      { status: 400 },
    );
  }
  if (!(FILTER_KINDS as readonly string[]).includes(kind)) {
    return NextResponse.json({ error: "Invalid filter kind" }, { status: 400 });
  }
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }
  const siblings = await prisma.productResearchFilter.findMany({
    where: { productId, kind },
  });
  const existing = siblings.find(
    (f) => f.value.toLowerCase() === value.toLowerCase(),
  );
  if (existing) {
    return NextResponse.json({ filter: existing });
  }
  const filter = await prisma.productResearchFilter.create({
    data: { productId, kind, value },
  });
  return NextResponse.json({ filter });
}

export async function DELETE(req: Request) {
  if (!(await requireSuper())) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const id = new URL(req.url).searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id required" }, { status: 400 });
  }
  await prisma.productResearchFilter.delete({ where: { id } }).catch(() => null);
  return NextResponse.json({ ok: true });
}

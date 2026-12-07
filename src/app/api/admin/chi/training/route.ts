import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, isManagerRole, isMongoObjectId } from "@/lib/auth";
import { canManageProduct } from "@/lib/admin-scope";
import { buildTrainingModulesForProduct } from "@/lib/training-content";

/** Create the default 6 modules for a product that has none (or missing ones). */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const productId = String(body.productId ?? "");
  if (!isMongoObjectId(productId)) {
    return NextResponse.json({ error: "Invalid product" }, { status: 400 });
  }
  if (!(await canManageProduct(user, productId))) {
    return NextResponse.json({ error: "Product not assigned to you" }, { status: 403 });
  }
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const existing = await prisma.trainingModule.findMany({
    where: { productId },
    select: { slug: true },
  });
  const have = new Set(existing.map((m) => m.slug));
  let created = 0;
  for (const m of buildTrainingModulesForProduct(product)) {
    if (have.has(m.slug)) continue;
    await prisma.trainingModule.create({
      data: {
        productId,
        order: m.order,
        slug: m.slug,
        title: m.title,
        bodyMarkdown: m.bodyMarkdown,
        quizJson: m.quizJson,
      },
    });
    created++;
  }
  return NextResponse.json({ created });
}

/** Edit a module's title / lesson text. */
export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const id = String(body.id ?? "");
  if (!isMongoObjectId(id)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }
  const mod = await prisma.trainingModule.findUnique({ where: { id } });
  if (!mod) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!(await canManageProduct(user, mod.productId))) {
    return NextResponse.json({ error: "Product not assigned to you" }, { status: 403 });
  }
  const title = body.title != null ? String(body.title).trim() : undefined;
  if (title !== undefined && !title) {
    return NextResponse.json({ error: "Title required" }, { status: 400 });
  }
  const updated = await prisma.trainingModule.update({
    where: { id },
    data: {
      title,
      bodyMarkdown:
        body.bodyMarkdown !== undefined ? String(body.bodyMarkdown) : undefined,
    },
  });
  return NextResponse.json(updated);
}

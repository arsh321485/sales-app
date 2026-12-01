import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { buildTrainingModulesForProduct } from "@/lib/training-content";

export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const productIds = Array.isArray(body.productIds)
    ? body.productIds.map(String)
    : [];
  if (!productIds.length) {
    return NextResponse.json({ error: "Pick at least one product" }, { status: 400 });
  }

  const products = await prisma.product.findMany({
    where: { id: { in: productIds }, isActive: true },
  });
  if (!products.length) {
    return NextResponse.json({ error: "No valid products" }, { status: 400 });
  }

  for (const p of products) {
    await prisma.sellerCertification.upsert({
      where: {
        userId_productId: { userId: session.id, productId: p.id },
      },
      create: {
        userId: session.id,
        productId: p.id,
        status: "in_training",
        modulesDone: 0,
      },
      update: { status: "in_training" },
    });

    const existingModules = await prisma.trainingModule.count({
      where: { productId: p.id },
    });
    if (existingModules === 0) {
      for (const m of buildTrainingModulesForProduct(p)) {
        await prisma.trainingModule.create({
          data: {
            productId: p.id,
            order: m.order,
            slug: m.slug,
            title: m.title,
            bodyMarkdown: m.bodyMarkdown,
            quizJson: m.quizJson,
          },
        });
      }
    }
  }

  return NextResponse.json({ ok: true, count: products.length });
}

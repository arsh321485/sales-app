import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, isManagerRole, isMongoObjectId } from "@/lib/auth";
import { isSuperAdminRole } from "@/lib/customerchi";
import { buildTrainingModulesForProduct } from "@/lib/training-content";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(
    await prisma.product.findMany({ orderBy: { name: "asc" } }),
  );
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const name = String(body.name ?? "").trim();
  const code = String(body.code ?? "").trim().toUpperCase();
  const prefix = String(body.prefix ?? code).trim().toUpperCase();
  const slug = body.slug != null ? String(body.slug).trim() || null : null;
  const tagline =
    body.tagline != null ? String(body.tagline).trim() || null : null;
  const seedTraining = body.seedTraining !== false;

  if (!name || !code) {
    return NextResponse.json({ error: "Name and code required" }, { status: 400 });
  }
  if (!/^[A-Z0-9]{1,8}$/.test(code)) {
    return NextResponse.json(
      { error: "Code must be 1–8 letters/numbers (e.g. VF)" },
      { status: 400 },
    );
  }

  try {
    const product = await prisma.product.create({
      data: {
        name,
        code,
        prefix,
        slug,
        tagline,
        nextNumber: 1,
        isActive: true,
      },
    });

    if (seedTraining) {
      for (const m of buildTrainingModulesForProduct(product)) {
        await prisma.trainingModule.create({
          data: {
            productId: product.id,
            order: m.order,
            slug: m.slug,
            title: m.title,
            bodyMarkdown: m.bodyMarkdown,
            quizJson: m.quizJson,
          },
        });
      }
    }

    // Product admins who create a product get it assigned to them
    if (!isSuperAdminRole(user.role)) {
      await prisma.productAdminAssignment.upsert({
        where: {
          userId_productId: { userId: user.id, productId: product.id },
        },
        create: { userId: user.id, productId: product.id },
        update: {},
      });
    }

    return NextResponse.json(product);
  } catch {
    return NextResponse.json({ error: "Code already exists" }, { status: 409 });
  }
}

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
  const superAdmin = user.role === "SuperAdmin";
  const rate = (v: unknown) => {
    if (v == null || v === "") return undefined;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  };
  // Rates, name and activation are platform-wide — super admin only.
  const platformFields = superAdmin
    ? {
        name: body.name != null ? String(body.name).trim() : undefined,
        prefix:
          body.prefix != null
            ? String(body.prefix).trim().toUpperCase()
            : undefined,
        slug:
          body.slug !== undefined
            ? String(body.slug ?? "").trim() || null
            : undefined,
        isActive: body.isActive != null ? Boolean(body.isActive) : undefined,
        discoveryRateUsd: rate(body.discoveryRateUsd),
        demoRateUsd: rate(body.demoRateUsd),
        signupRateUsd: rate(body.signupRateUsd),
        adoptionRateUsd: rate(body.adoptionRateUsd),
        renewalRateUsd: rate(body.renewalRateUsd),
      }
    : {};
  return NextResponse.json(
    await prisma.product.update({
      where: { id },
      data: {
        ...platformFields,
        tagline:
          body.tagline !== undefined
            ? String(body.tagline ?? "").trim() || null
            : undefined,
      },
    }),
  );
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "SuperAdmin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!isMongoObjectId(id)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }
  const leads = await prisma.lead.count({ where: { productId: id, isDeleted: false } });
  if (leads > 0) {
    return NextResponse.json(
      { error: "Product has leads — deactivate instead" },
      { status: 400 },
    );
  }
  await prisma.trainingModule.deleteMany({ where: { productId: id } });
  await prisma.productAdminAssignment.deleteMany({ where: { productId: id } });
  await prisma.product.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

/**
 * Upserts clean demo accounts for boss handoff.
 * Usage: node scripts/seed-demo-accounts.mjs
 */
import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();

const ACCOUNTS = [
  {
    email: "admin@company.com",
    password: "Admin@12345",
    name: "System Admin",
    role: "SuperAdmin",
  },
  {
    email: "productadmin@company.com",
    password: "Admin@12345",
    name: "Product Admin",
    role: "ProductAdmin",
  },
  {
    email: "seller@company.com",
    password: "Seller@12345",
    name: "Demo Seller",
    role: "Seller",
  },
];

async function ensureTraining(product) {
  const count = await prisma.trainingModule.count({ where: { productId: product.id } });
  if (count > 0) return;
  const modules = [
    { order: 1, slug: "basics", title: "Product basics" },
    { order: 2, slug: "who-buys", title: "Who buys it" },
    { order: 3, slug: "pitch", title: "The pitch" },
    { order: 4, slug: "demo", title: "Running a demo" },
    { order: 5, slug: "objections", title: "Handling objections" },
    { order: 6, slug: "quiz", title: "Certification quiz" },
  ];
  for (const m of modules) {
    await prisma.trainingModule.create({
      data: {
        productId: product.id,
        ...m,
        bodyMarkdown:
          m.slug === "quiz"
            ? null
            : `## ${m.title}\n\nTraining for **${product.slug || product.name}**.`,
        quizJson:
          m.slug === "quiz"
            ? JSON.stringify([
                {
                  q: "First paid step?",
                  options: ["Discovery call", "Ignore", "Invoice only", "Social only"],
                  answer: 0,
                },
                {
                  q: "Corporate email required?",
                  options: ["Yes", "No", "Only Zoom", "Only KYU"],
                  answer: 0,
                },
                {
                  q: "Notes due within?",
                  options: ["1 hour", "1 week", "Never", "1 month"],
                  answer: 0,
                },
                {
                  q: "Discovery pays?",
                  options: ["$40", "$400", "$4", "$0"],
                  answer: 0,
                },
                {
                  q: "Pass mark?",
                  options: ["4 of 5", "1 of 5", "5 only", "0"],
                  answer: 0,
                },
              ])
            : null,
      },
    });
  }
}

async function main() {
  const passwordHashes = {};
  for (const a of ACCOUNTS) {
    passwordHashes[a.email] = await hash(a.password, 12);
  }

  const users = {};
  for (const a of ACCOUNTS) {
    const user = await prisma.user.upsert({
      where: { email: a.email },
      create: {
        email: a.email,
        name: a.name,
        passwordHash: passwordHashes[a.email],
        role: a.role,
        isActive: true,
        emailVerified: true,
        kyuStatus: a.role === "Seller" ? "not_started" : "verified",
        country: "United Arab Emirates",
      },
      update: {
        name: a.name,
        passwordHash: passwordHashes[a.email],
        role: a.role,
        isActive: true,
        emailVerified: true,
      },
    });
    users[a.role] = user;
    console.log(`OK ${a.role}: ${a.email}`);
  }

  const products = await prisma.product.findMany({ where: { isActive: true } });
  const vf =
    products.find((p) => p.code === "VF") ||
    products.find((p) => (p.slug || "").includes("vapt")) ||
    products[0];

  if (!vf) {
    console.log("No products found — create products in admin first.");
  } else {
    await ensureTraining(vf);

    // Assign product admin to all active products (or at least VF)
    for (const p of products) {
      await prisma.productAdminAssignment.upsert({
        where: {
          userId_productId: {
            userId: users.ProductAdmin.id,
            productId: p.id,
          },
        },
        create: {
          userId: users.ProductAdmin.id,
          productId: p.id,
          coverage: "lead",
        },
        update: { coverage: "lead" },
      });
    }
    console.log(`Product admin assigned to ${products.length} product(s)`);

    // Clean seller: certified on VF only, ready to check in
    const modules = await prisma.trainingModule.count({ where: { productId: vf.id } });
    await prisma.sellerCertification.upsert({
      where: {
        userId_productId: {
          userId: users.Seller.id,
          productId: vf.id,
        },
      },
      create: {
        userId: users.Seller.id,
        productId: vf.id,
        status: "certified",
        modulesDone: modules,
        quizScore: 5,
        certifiedAt: new Date(),
      },
      update: {
        status: "certified",
        modulesDone: modules,
        quizScore: 5,
        certifiedAt: new Date(),
      },
    });
    console.log(`Seller certified on ${vf.slug || vf.name} (${vf.code})`);
  }

  console.log("\n--- Demo logins ---");
  for (const a of ACCOUNTS) {
    console.log(`${a.role.padEnd(12)} ${a.email} / ${a.password}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

/**
 * Remove demo / e2e seller accounts. Keeps SuperAdmin + ProductAdmin.
 * Usage: node scripts/cleanup-demo-sellers.mjs
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const DEMO_EMAILS = new Set([
  "seller@company.com",
  "seller@example.com",
  "demo@company.com",
  "arshmittal740@gmail.com",
  "arsh.mttal@secureitlabservices.com",
  "asha234@gmail.com",
]);

function isDemoSeller(user) {
  const email = (user.email || "").toLowerCase();
  if (DEMO_EMAILS.has(email)) return true;
  if (email.includes("e2e.") && email.endsWith("@example.com")) return true;
  if (email.endsWith("@example.com") && user.role === "Seller") return true;
  if (user.name === "Demo Seller") return true;
  if ((user.name || "").toLowerCase() === "arsh") return true;
  return false;
}

async function main() {
  const sellers = await prisma.user.findMany({
    where: {
      role: { in: ["Seller", "SalesMember", "SocialMediaManager"] },
    },
  });

  const victims = sellers.filter(isDemoSeller);
  console.log(`Found ${victims.length} demo seller(s) to remove:`);
  for (const u of victims) console.log(`  - ${u.name} <${u.email}>`);

  for (const u of victims) {
    const id = u.id;

    await prisma.sellerDayTask.deleteMany({ where: { sellerId: id } });
    await prisma.sellerGoal.deleteMany({ where: { sellerId: id } });
    await prisma.sellerCertification.deleteMany({ where: { userId: id } });
    await prisma.checkIn.deleteMany({ where: { userId: id } });
    await prisma.deliverable.deleteMany({ where: { sellerId: id } });
    await prisma.notification.deleteMany({ where: { userId: id } });
    await prisma.productAdminAssignment.deleteMany({ where: { userId: id } });

    // Unassign leads (keep prospects for reassignment)
    await prisma.lead.updateMany({
      where: { ownerId: id },
      data: { ownerId: null },
    });

    await prisma.user.delete({ where: { id } });
    console.log(`Deleted ${u.email}`);
  }

  const remaining = await prisma.user.findMany({
    where: {
      role: { in: ["Seller", "SalesMember", "SocialMediaManager"] },
      isActive: true,
    },
    orderBy: { name: "asc" },
    select: { name: true, email: true, role: true },
  });

  console.log("\nRemaining sellers:");
  if (!remaining.length) console.log("  (none — new sellers sign up at /signup)");
  else remaining.forEach((s) => console.log(`  - ${s.name} <${s.email}>`));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

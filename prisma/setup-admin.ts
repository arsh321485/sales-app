import "dotenv/config";
import { hash } from "bcryptjs";
import { PrismaClient } from "@prisma/client";

/**
 * Create or update Super Admin from ADMIN_EMAIL / ADMIN_PASSWORD in .env.
 * Login always checks the DB hash — changing .env alone does not change login.
 */
const prisma = new PrismaClient();

async function main() {
  const email = (process.env.ADMIN_EMAIL ?? "admin@company.com").toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "Admin@12345";
  const name = process.env.ADMIN_NAME ?? "System Admin";

  if (!password || password.length < 8) {
    throw new Error("ADMIN_PASSWORD must be at least 8 characters");
  }

  const passwordHash = await hash(password, 12);
  const existing = await prisma.user.findUnique({ where: { email } });

  if (existing) {
    await prisma.user.update({
      where: { email },
      data: {
        passwordHash,
        name: existing.name || name,
        role: "SuperAdmin",
        isActive: true,
      },
    });
    console.log(`Super Admin password updated for: ${email}`);
    console.log("Sign in with that email and ADMIN_PASSWORD from .env.");
    return;
  }

  await prisma.user.create({
    data: {
      email,
      name,
      role: "SuperAdmin",
      passwordHash,
    },
  });

  console.log(`Super Admin created: ${email}`);
  console.log("Sign in with that email and ADMIN_PASSWORD from .env.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

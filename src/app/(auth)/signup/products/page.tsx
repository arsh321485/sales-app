import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { AuthShell } from "@/components/chi/auth-shell";
import { ChooseProductsForm } from "@/components/chi/choose-products-form";

export const dynamic = "force-dynamic";

export default async function ChooseProductsPage() {
  const user = await requireUser();
  if (!user.emailVerified) redirect("/signup/verify");

  const products = await prisma.product.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
  });

  return (
    <AuthShell step={3}>
      <div className="max-w-3xl">
        <h1
          className="text-[clamp(28px,4vw,40px)] font-bold leading-[1.1]"
          style={{ fontStretch: "118%" }}
        >
          Choose the products you want to sell
        </h1>
        <p className="mt-3 text-[17px] text-[#5C5557]">
          Your account is verified. Pick one or more, then choose the countries you will sell
          each one in.
        </p>
        <ChooseProductsForm
          products={products.map((p) => ({
            id: p.id,
            name: p.slug || p.name,
            code: p.code,
            slug: p.slug,
            oneLiner: p.tagline,
          }))}
        />
      </div>
    </AuthShell>
  );
}

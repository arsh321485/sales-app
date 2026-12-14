import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireManager } from "@/lib/auth";
import {
  productComparison,
  resolveScope,
  withParams,
} from "@/lib/admin-stats";
import { AdminShell } from "@/components/chi/admin-shell";
import { ProductCompareTable } from "@/components/chi/activity-overview";
import {
  EmptyNote,
  ProductSelector,
  Section,
} from "@/components/chi/admin-ui";
import { KitManager } from "@/components/chi/kit-manager";
import { ProductCreateForm } from "@/components/chi/product-create-form";
import { ProductProfileForm } from "@/components/chi/product-profile-form";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string }>;
}) {
  const user = await requireManager();
  const sp = await searchParams;
  const scope = await resolveScope(user, sp.product);

  // Single-product admins land straight in their kit
  const focusId =
    scope.selectedId ?? (scope.products.length === 1 ? scope.products[0].id : null);
  const shown = focusId
    ? scope.products.filter((p) => p.id === focusId)
    : scope.products;

  const [compare, details, resources, modules] = await Promise.all([
    productComparison(scope.products),
    prisma.product.findMany({
      where: { id: { in: shown.map((p) => p.id) } },
      orderBy: { name: "asc" },
    }),
    focusId
      ? prisma.salesResource.findMany({
          where: { productId: focusId },
          orderBy: [{ resourceType: "asc" }, { title: "asc" }],
        })
      : Promise.resolve([]),
    focusId
      ? prisma.trainingModule.findMany({
          where: { productId: focusId },
          orderBy: { order: "asc" },
          select: { id: true, title: true, order: true },
        })
      : Promise.resolve([]),
  ]);

  const focus = details.find((p) => p.id === focusId) ?? null;

  return (
    <AdminShell
      eyebrow={scope.isSuper ? "Super admin · Products" : "Product admin · Products"}
      title="Products and selling kit"
    >
      <p className="text-[15px] text-[#5C5557]">
        {scope.isSuper
          ? "Every product, its selling kit, rates and training. Add a new product anytime."
          : "Your assigned products — manage the selling kit sellers use. You can also add a new product."}
      </p>

      <ProductCreateForm />

      <ProductSelector
        basePath="/admin/products"
        products={scope.products}
        selectedId={scope.selectedId}
        allLabel={scope.isSuper ? "All products" : "All my products"}
      />

      <Section title={scope.isSuper || scope.products.length > 1 ? "Compare products" : "Product snapshot"}>
        {compare.length ? (
          <ProductCompareTable
            rows={focusId ? compare.filter((c) => c.id === focusId) : compare}
          />
        ) : (
          <EmptyNote>No products available.</EmptyNote>
        )}
      </Section>

      {!focus ? (
        <Section title="Open a product to manage its kit">
          <ul className="grid gap-3 md:grid-cols-2">
            {details.map((p) => (
              <li key={p.id}>
                <Link
                  href={withParams("/admin/products", { product: p.id })}
                  className="block rounded-[3px] border border-[#E7E2E3] px-4 py-3 hover:border-[var(--blue)]"
                >
                  <span className="font-semibold text-[var(--blue)]">
                    {p.code} · {p.slug || p.name}
                  </span>
                  <span className="mt-1 block text-sm text-[#5C5557]">
                    {p.tagline || "Selling kit, rates and training"}
                  </span>
                </Link>
              </li>
            ))}
            {details.length === 0 ? (
              <EmptyNote>No products yet.</EmptyNote>
            ) : null}
          </ul>
        </Section>
      ) : (
        <>
          <Section
            title={`${focus.code} · ${focus.name} — details`}
            action={
              focus.slug ? (
                <a
                  href={
                    /^https?:\/\//i.test(focus.slug)
                      ? focus.slug
                      : `https://${focus.slug}`
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-semibold text-[var(--blue)] hover:underline"
                >
                  Website: {focus.slug}
                </a>
              ) : (
                <span className="text-sm text-[#7A7275]">No website set</span>
              )
            }
          >
            <ProductProfileForm
              id={focus.id}
              tagline={focus.tagline ?? ""}
              website={focus.slug}
              canEditRates={scope.isSuper}
              canEditWebsite={scope.isSuper}
              rates={{
                discoveryRateUsd: focus.discoveryRateUsd,
                demoRateUsd: focus.demoRateUsd,
                signupRateUsd: focus.signupRateUsd,
                adoptionRateUsd: focus.adoptionRateUsd,
                renewalRateUsd: focus.renewalRateUsd,
              }}
            />
          </Section>

          <Section title="Selling kit">
            <KitManager
              productId={focus.id}
              items={resources.map((r) => ({
                id: r.id,
                title: r.title,
                resourceType: r.resourceType,
                sharePointUrl: r.sharePointUrl,
                isActive: r.isActive,
              }))}
            />
          </Section>

          <Section
            title="Training modules"
            action={
              <Link
                href={withParams("/admin/training", { product: focus.id })}
                className="text-sm font-semibold text-[var(--blue)] hover:underline"
              >
                Edit training →
              </Link>
            }
          >
            {modules.length ? (
              <ol className="list-decimal space-y-1 pl-5 text-sm text-[#5C5557]">
                {modules.map((m) => (
                  <li key={m.id}>{m.title}</li>
                ))}
              </ol>
            ) : (
              <EmptyNote>
                No training modules yet —{" "}
                <Link
                  href={withParams("/admin/training", { product: focus.id })}
                  className="font-semibold text-[var(--blue)]"
                >
                  create them
                </Link>
                .
              </EmptyNote>
            )}
          </Section>
        </>
      )}
    </AdminShell>
  );
}

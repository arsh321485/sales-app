import Link from "next/link";
import { prisma } from "@/lib/db";
import {
  QUALIFICATION_FORM_EMBED_URL,
  qualificationFormForProduct,
} from "@/lib/qualification-form";

export const dynamic = "force-dynamic";

export default async function PartnershipPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string }>;
}) {
  const sp = await searchParams;
  const products = await prisma.product.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: { id: true, code: true, name: true, slug: true, tagline: true },
  });
  const selected =
    products.find(
      (p) =>
        p.id === sp.product ||
        p.code.toLowerCase() === sp.product?.toLowerCase() ||
        p.slug === sp.product,
    ) ?? null;

  return (
    <main className="min-h-screen bg-[#FFF8F2] text-[var(--ink)]">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <p className="text-sm">
          <Link href="/" className="font-semibold text-[var(--blue)]">
            ← customerchi.com
          </Link>
        </p>
        <p className="lp-eyebrow mt-6 text-[var(--orange)]">Partnership</p>
        <h1 className="mt-2 text-4xl font-bold tracking-tight">
          Request a quote
        </h1>
        <p className="mt-3 max-w-2xl text-[15px] text-[#5C5557]">
          Pick the product you want to partner on, then fill the qualification
          form. We use this for every product on customerchi.
        </p>

        <section className="mt-8">
          <h2 className="text-lg font-bold">Products</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {products.map((p) => {
              const active = selected?.id === p.id;
              return (
                <li key={p.id}>
                  <Link
                    href={`/partnership?product=${encodeURIComponent(p.code)}`}
                    className={`block rounded-[3px] border px-4 py-3 ${
                      active
                        ? "border-[var(--blue)] bg-white shadow-sm"
                        : "border-[#E7E2E3] bg-white hover:border-[var(--blue)]"
                    }`}
                  >
                    <span className="font-semibold">
                      {p.code} · {p.slug || p.name}
                    </span>
                    {p.tagline ? (
                      <span className="mt-1 block text-sm text-[#5C5557]">
                        {p.tagline}
                      </span>
                    ) : null}
                    <span className="mt-2 inline-block text-sm font-semibold text-[var(--blue)]">
                      Request a quote →
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="mt-10 rounded-md border border-[#E7E2E3] bg-white p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold">
              Qualification form
              {selected ? ` · ${selected.slug || selected.name}` : ""}
            </h2>
            <a
              href={qualificationFormForProduct(
                selected?.slug || selected?.name || null,
              )}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-semibold text-[var(--blue)]"
            >
              Open in new tab
            </a>
          </div>
          <div className="mt-4 overflow-hidden rounded-[3px] border border-[#F0E8EA]">
            <iframe
              title="Qualification form"
              src={QUALIFICATION_FORM_EMBED_URL}
              className="h-[min(80vh,900px)] w-full"
            />
          </div>
        </section>
      </div>
    </main>
  );
}

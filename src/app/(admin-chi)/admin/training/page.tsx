import { prisma } from "@/lib/db";
import { requireManager } from "@/lib/auth";
import { resolveScope } from "@/lib/admin-stats";
import { AdminShell } from "@/components/chi/admin-shell";
import {
  EmptyNote,
  ProductSelector,
  Section,
} from "@/components/chi/admin-ui";
import { TrainingAdmin } from "@/components/chi/training-admin";

export const dynamic = "force-dynamic";

export default async function AdminTrainingPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string }>;
}) {
  const user = await requireManager();
  const sp = await searchParams;
  const scope = await resolveScope(user, sp.product);

  const focusId = scope.selectedId ?? scope.products[0]?.id ?? null;
  const focus = scope.products.find((p) => p.id === focusId) ?? null;

  const [modules, counts, certified] = await Promise.all([
    focusId
      ? prisma.trainingModule.findMany({
          where: { productId: focusId },
          orderBy: { order: "asc" },
        })
      : Promise.resolve([]),
    prisma.trainingModule.findMany({
      where: { productId: { in: scope.allIds.length ? scope.allIds : ["none"] } },
      select: { productId: true },
    }),
    focusId
      ? prisma.sellerCertification.groupBy({
          by: ["status"],
          where: { productId: focusId },
          _count: { _all: true },
        })
      : Promise.resolve([]),
  ]);

  const countBy = new Map<string, number>();
  for (const c of counts) countBy.set(c.productId, (countBy.get(c.productId) ?? 0) + 1);

  return (
    <AdminShell
      eyebrow={scope.isSuper ? "Super admin · Training" : "Product admin · Training"}
      title="Training modules"
    >
      <p className="text-[15px] text-[#5C5557]">
        Every product needs its lesson modules and certification quiz before
        sellers can unlock work.
      </p>

      <ProductSelector
        basePath="/admin/training"
        products={scope.products}
        selectedId={focusId}
        allLabel="All products"
      />

      {scope.products.length > 1 ? (
        <ul className="flex flex-wrap gap-2 text-sm">
          {scope.products.map((p) => (
            <li
              key={p.id}
              className="rounded-[3px] border border-[#E7E2E3] bg-white px-3 py-1.5"
            >
              {p.code}:{" "}
              <strong
                className={countBy.get(p.id) ? "" : "text-[var(--red-flag)]"}
              >
                {countBy.get(p.id) ?? 0}/6 modules
              </strong>
            </li>
          ))}
        </ul>
      ) : null}

      {!focus ? (
        <EmptyNote>No products available for training.</EmptyNote>
      ) : (
        <Section
          title={`${focus.code} · ${focus.label}`}
          action={
            <span className="text-sm text-[#5C5557]">
              {certified.map((c) => `${c._count._all} ${c.status.replace(/_/g, " ")}`).join(" · ") ||
                "No sellers enrolled yet"}
            </span>
          }
        >
          <TrainingAdmin
            productId={focus.id}
            modules={modules.map((m) => ({
              id: m.id,
              order: m.order,
              slug: m.slug,
              title: m.title,
              bodyMarkdown: m.bodyMarkdown ?? "",
              hasQuiz: Boolean(m.quizJson),
            }))}
          />
        </Section>
      )}
    </AdminShell>
  );
}

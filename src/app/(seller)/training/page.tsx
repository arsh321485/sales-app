import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { QUIZ_PASS_MARK } from "@/lib/customerchi";
import { TrainingActions } from "@/components/chi/training-actions";

export const dynamic = "force-dynamic";

export default async function TrainingPage() {
  const user = await requireUser();
  const certs = await prisma.sellerCertification.findMany({
    where: { userId: user.id },
    include: {
      product: {
        include: { trainingModules: { orderBy: { order: "asc" } } },
      },
    },
  });

  const totalModules = certs.reduce(
    (n, c) => n + c.product.trainingModules.length,
    0,
  );
  const doneModules = certs.reduce((n, c) => n + c.modulesDone, 0);
  const allCertified =
    certs.length > 0 && certs.every((c) => c.status === "certified");
  const firstName = user.name.split(" ")[0] || user.name;

  return (
    <div className="space-y-8">
      <div className="rounded-md border border-[#E7E2E3] bg-white p-6 sm:p-8">
        <p className="lp-eyebrow text-[var(--orange)]">
          {allCertified ? "Training complete" : "Step 4 of 4 · Training"}
        </p>
        <h1
          className="mt-2 text-[clamp(28px,3.5vw,36px)] font-bold leading-[1.1]"
          style={{ fontStretch: "118%" }}
        >
          {allCertified
            ? "You're certified. Your workspace is unlocked."
            : `Welcome to customerchi.com, ${firstName}`}
        </h1>
        <p className="mt-3 max-w-2xl text-[15px] text-[#5C5557]">
          {allCertified
            ? "You can now sell your products. Check in to start your working session; your time is recorded from check-in to check-out."
            : "Finish the training for your products to unlock your workspace. Each product takes about 75 minutes, and you can stop and pick up where you left off."}
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
          <span className="rounded-[3px] bg-[#FEF3DD] px-3 py-1.5 font-semibold text-[#8A5A00]">
            {doneModules} of {totalModules || 12} modules done
          </span>
          {!allCertified ? (
            <span className="text-[#5C5557]">
              Your workspace unlocks when you finish
            </span>
          ) : (
            <Link href="/check-in" className="lp-btn lp-btn-amber !min-h-10 !px-4">
              Check in and start
            </Link>
          )}
        </div>
      </div>

      {certs.length === 0 ? (
        <div className="chi-card p-6 text-sm">
          No products in training.{" "}
          <Link href="/signup/products" className="font-semibold text-[var(--blue)]">
            Choose products
          </Link>
        </div>
      ) : (
        certs.map((c) => {
          const modules = c.product.trainingModules;
          const productLabel = c.product.slug || c.product.name;
          return (
            <section
              key={c.id}
              className="rounded-md border border-[#E7E2E3] bg-white p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--amber)] text-xs font-bold text-[var(--ink)]"
                  >
                    {c.product.code}
                  </span>
                  <div>
                    <h2 className="text-xl font-bold">{productLabel}</h2>
                    <p className="text-sm text-[#5C5557]">
                      {c.modulesDone} of {modules.length} modules · about{" "}
                      {modules.length * 12} min · pass mark {QUIZ_PASS_MARK} of 5
                    </p>
                  </div>
                </div>
                <span
                  className={`rounded-[3px] px-2.5 py-1 text-xs font-semibold ${
                    c.status === "certified"
                      ? "bg-emerald-50 text-emerald-800"
                      : "bg-[#FEF3DD] text-[#8A5A00]"
                  }`}
                >
                  {c.status === "certified"
                    ? "Certified"
                    : c.modulesDone === 0
                      ? "Not started"
                      : "In progress"}
                </span>
              </div>

              <ol className="mt-5 space-y-2">
                {modules.map((m) => {
                  const done = m.order <= c.modulesDone;
                  const current = m.order === c.modulesDone + 1;
                  return (
                    <li
                      key={m.id}
                      className={`flex items-center justify-between gap-3 rounded-[3px] border px-3 py-2.5 text-sm ${
                        current
                          ? "border-[var(--blue)] bg-[#F3F6FC]"
                          : "border-[#E7E2E3]"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <span
                          className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                            done
                              ? "bg-[var(--ink)] text-[var(--amber)]"
                              : "bg-[#F0E8EA] text-[#5C5557]"
                          }`}
                        >
                          {done ? "✓" : m.order}
                        </span>
                        <span>
                          <span className="font-semibold">{m.title}</span>
                          {m.slug === "quiz" ? (
                            <span className="ml-2 text-[#7A7275]">
                              pass mark {QUIZ_PASS_MARK} of 5
                            </span>
                          ) : null}
                        </span>
                      </span>
                      {done ? (
                        <span className="text-emerald-700">Done</span>
                      ) : current ? (
                        <span className="font-semibold text-[var(--blue)]">Start</span>
                      ) : (
                        <span className="text-[#7A7275]">Locked</span>
                      )}
                    </li>
                  );
                })}
              </ol>

              <TrainingActions
                certificationId={c.id}
                productId={c.productId}
                status={c.status}
                modulesDone={c.modulesDone}
                modules={modules.map((m) => ({
                  id: m.id,
                  order: m.order,
                  slug: m.slug,
                  title: m.title,
                  bodyMarkdown: m.bodyMarkdown,
                  quizJson: m.quizJson,
                }))}
              />
            </section>
          );
        })
      )}

      {!allCertified ? (
        <div className="rounded-md border border-[#F3DDB0] bg-[#FEF3DD] p-5">
          <h3 className="font-semibold text-[var(--ink)]">Available now</h3>
          <p className="mt-1 text-sm text-[#5C5557]">
            Start your Know your user checks while you train. Payouts begin only once they
            are complete.
          </p>
          <Link
            href="/account"
            className="mt-3 inline-flex font-semibold text-[var(--blue)]"
          >
            Start Know your user
          </Link>
        </div>
      ) : (
        <div className="rounded-md border border-[#F3DDB0] bg-[#FEF3DD] p-5">
          <h3 className="font-semibold text-[var(--ink)]">Before your first payout</h3>
          <p className="mt-1 text-sm text-[#5C5557]">
            Complete your Know your user checks. You can work and earn now, but payouts are
            held until they are done.
          </p>
          <Link
            href="/account"
            className="mt-3 inline-flex font-semibold text-[var(--blue)]"
          >
            Complete Know your user
          </Link>
        </div>
      )}
    </div>
  );
}

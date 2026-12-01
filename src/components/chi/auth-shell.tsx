import Link from "next/link";
import { ChiLogo } from "@/components/chi/logo";

const STEPS = [
  { n: 1, label: "Account" },
  { n: 2, label: "Verify" },
  { n: 3, label: "Product" },
  { n: 4, label: "Training" },
] as const;

export function AuthShell({
  step,
  children,
  rightLink,
}: {
  step: 1 | 2 | 3 | 4;
  children: React.ReactNode;
  rightLink?: { href: string; label: string };
}) {
  return (
    <div className="min-h-screen bg-[#FFF8F2] text-[var(--ink)]">
      <header className="lp-wrap flex items-center justify-between py-5">
        <Link href="/">
          <ChiLogo />
        </Link>
        {rightLink ? (
          <Link href={rightLink.href} className="lp-nav">
            {rightLink.label}
          </Link>
        ) : null}
      </header>

      <div className="lp-wrap pb-6">
        <ol className="flex flex-wrap gap-2" aria-label="Sign-up progress">
          {STEPS.map((s) => {
            const done = s.n < step;
            const current = s.n === step;
            return (
              <li
                key={s.n}
                className={`flex min-h-10 items-center gap-2 rounded-[3px] px-3 text-sm font-semibold ${
                  current
                    ? "bg-[var(--ink)] text-white"
                    : done
                      ? "bg-[var(--amber)]/30 text-[var(--ink)]"
                      : "bg-white text-[#7A7275] border border-[#E7E2E3]"
                }`}
              >
                <span aria-hidden>
                  {done ? "✓" : s.n}
                  {" · "}
                </span>
                {s.label}
                {current ? (
                  <span className="sr-only">(current)</span>
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>

      <main className="lp-wrap pb-16">{children}</main>
    </div>
  );
}

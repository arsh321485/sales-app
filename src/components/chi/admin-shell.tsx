"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChiLogo } from "@/components/chi/logo";

const LINKS = [
  { href: "/admin/overview", label: "Overview" },
  { href: "/admin/tasks", label: "Day plans" },
  { href: "/admin/goals", label: "Goals" },
  { href: "/admin/campaigns", label: "Campaigns" },
  { href: "/admin/social", label: "Social" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/kyu", label: "Know your user" },
  { href: "/admin/payouts", label: "Payouts" },
  { href: "/admin/integrations", label: "Integrations" },
  { href: "/super", label: "Super admin" },
];

export function AdminShell({
  title,
  eyebrow,
  children,
}: {
  title: string;
  eyebrow?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[#FFF8F2] text-[var(--ink)]">
      <header className="border-b border-[#E7E2E3] bg-white">
        <div className="lp-wrap flex flex-wrap items-center justify-between gap-4 py-4">
          <Link href="/admin/overview" className="shrink-0">
            <ChiLogo />
          </Link>
          <nav className="flex flex-wrap gap-1">
            {LINKS.map((l) => {
              const active =
                pathname === l.href ||
                (l.href !== "/super" && pathname.startsWith(`${l.href}/`));
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className={
                    active
                      ? "rounded-[3px] bg-[#FEF3DD] px-3 py-2 text-sm font-semibold text-[var(--ink)]"
                      : "rounded-[3px] px-3 py-2 text-sm font-medium text-[#5C5557] hover:bg-[#FEF3DD] hover:text-[var(--ink)]"
                  }
                >
                  {l.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>
      <main className="lp-wrap space-y-6 py-8 pb-16">
        <div>
          {eyebrow ? (
            <p className="lp-eyebrow text-[var(--orange)]">{eyebrow}</p>
          ) : null}
          <h1
            className="mt-1 text-[clamp(28px,3.5vw,36px)] font-bold leading-[1.1]"
            style={{ fontStretch: "118%" }}
          >
            {title}
          </h1>
        </div>
        {children}
      </main>
    </div>
  );
}

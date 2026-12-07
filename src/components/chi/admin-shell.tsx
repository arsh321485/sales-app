import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser, isManagerRole } from "@/lib/auth";
import { isSuperAdminRole } from "@/lib/customerchi";
import { adminHomeFor, adminNavFor } from "@/lib/admin-nav";
import { ChiLogo } from "@/components/chi/logo";
import { AdminNav } from "@/components/chi/admin-nav";

/** Sidebar + frame shared by every Super admin and Product admin screen. */
export async function AdminChrome({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!isManagerRole(user.role)) redirect("/today");

  const groups = adminNavFor(user.role);
  const home = adminHomeFor(user.role);
  const superAdmin = isSuperAdminRole(user.role);

  return (
    <div className="min-h-screen bg-[#FFF8F2] text-[var(--ink)] lg:flex">
      <aside className="hidden w-64 shrink-0 flex-col bg-[var(--ink)] text-white lg:flex lg:sticky lg:top-0 lg:h-screen">
        <div className="border-b border-white/10 px-4 py-5">
          <Link href={home}>
            <ChiLogo inverted />
          </Link>
          <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--amber)]">
            {superAdmin ? "Super admin" : "Product admin"}
          </p>
        </div>
        <div className="flex-1 overflow-y-auto px-2 py-4">
          <AdminNav groups={groups} />
        </div>
        <div className="space-y-2 border-t border-white/10 px-4 py-4 text-xs">
          <div>
            <p className="font-medium text-white">{user.name}</p>
            <p className="text-white/50">{user.email}</p>
          </div>
          <form action="/api/auth/logout" method="POST">
            <button
              type="submit"
              className="text-white/60 hover:text-white"
            >
              Sign out
            </button>
          </form>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="border-b border-[#E7E2E3] bg-white lg:hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <Link href={home}>
              <ChiLogo />
            </Link>
            <form action="/api/auth/logout" method="POST">
              <button type="submit" className="text-sm text-[#5C5557]">
                Sign out
              </button>
            </form>
          </div>
          <details className="border-t border-[#E7E2E3] bg-[var(--ink)] px-4 py-3 text-white">
            <summary className="cursor-pointer text-sm font-semibold">
              {superAdmin ? "Super admin menu" : "Product admin menu"}
            </summary>
            <div className="mt-3">
              <AdminNav groups={groups} mobile />
            </div>
          </details>
        </header>
        <div className="mx-auto w-full max-w-[1180px] px-4 py-8 pb-16 sm:px-6 lg:px-10">
          {children}
        </div>
      </div>
    </div>
  );
}

export async function AdminShell({
  title,
  eyebrow,
  children,
}: {
  title: string;
  eyebrow?: string;
  children: React.ReactNode;
}) {
  return (
    <AdminChrome>
      <div className="space-y-6">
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
      </div>
    </AdminChrome>
  );
}

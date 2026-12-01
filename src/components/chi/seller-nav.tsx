"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  CalendarDays,
  Package,
  Share2,
  Banknote,
  GraduationCap,
  UserRound,
  ClipboardList,
  Briefcase,
  Bell,
  LogOut,
} from "lucide-react";
import { ChiLogo } from "@/components/chi/logo";
import { cn } from "@/lib/constants";

const sellerLinks = [
  { href: "/today", label: "Today", icon: ClipboardList },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/work", label: "Work", icon: Briefcase },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/products", label: "Products", icon: Package },
  { href: "/social", label: "Social", icon: Share2 },
  { href: "/earnings", label: "Earnings", icon: Banknote },
  { href: "/training", label: "Training", icon: GraduationCap },
  { href: "/account", label: "Account", icon: UserRound },
];

export function SellerNav({
  user,
  flagCount = 0,
}: {
  user: { name: string; role: string };
  flagCount?: number;
}) {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <aside className="flex h-full w-56 shrink-0 flex-col bg-[var(--ink)] text-[var(--sidebar-fg)]">
      <div className="border-b border-white/10 px-4 py-5">
        <ChiLogo className="[&_span:last-child]:text-white" />
        <p className="mt-2 text-[11px] uppercase tracking-[0.16em] text-white/45">
          Seller workspace
        </p>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 py-3">
        {sellerLinks.map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors",
                active
                  ? "bg-[var(--orange)] text-white"
                  : "text-white/70 hover:bg-white/5 hover:text-white",
              )}
            >
              <Icon className="h-4 w-4 shrink-0 opacity-90" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-3 border-t border-white/10 px-4 py-4 text-xs">
        <Link
          href="/notifications"
          className="flex items-center gap-2 text-white/70 hover:text-white"
        >
          <Bell className="h-3.5 w-3.5" />
          Bell
          {flagCount > 0 ? (
            <span className="rounded-full bg-[var(--red-flag)] px-1.5 py-0.5 text-[10px] font-bold text-white">
              {flagCount}
            </span>
          ) : null}
        </Link>
        <div>
          <p className="font-medium text-white">{user.name}</p>
          <p className="text-white/45">{user.role}</p>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="inline-flex items-center gap-1.5 text-white/55 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" /> Sign out
        </button>
      </div>
    </aside>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { AdminNavGroup } from "@/lib/admin-nav";

function isActive(
  pathname: string,
  item: { href: string; match?: string[]; exact?: boolean },
): boolean {
  if (item.exact) return pathname === item.href;
  const prefixes = [item.href, ...(item.match ?? [])];
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function AdminNav({
  groups,
  mobile = false,
}: {
  groups: AdminNavGroup[];
  mobile?: boolean;
}) {
  const pathname = usePathname();

  return (
    <nav className={mobile ? "space-y-4" : "space-y-5"}>
      {groups.map((g) => (
        <div key={g.title}>
          <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/40">
            {g.title}
          </p>
          <ul className="space-y-0.5">
            {g.items.map((item) => {
              const active = isActive(pathname, item);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={
                      active
                        ? "block rounded-lg bg-[var(--orange)] px-3 py-2 text-sm font-semibold text-white"
                        : "block rounded-lg px-3 py-2 text-sm text-white/75 transition-colors hover:bg-white/10 hover:text-white"
                    }
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/constants";

export function ProductTabs({
  products,
  basePath,
  activeId,
  allHref,
  allLabel = "All products",
}: {
  products: { id: string; name: string; code: string }[];
  /** When set, links go to `${basePath}/${id}` (product workspace). */
  basePath?: string;
  activeId?: string | null;
  /** Link for "all" — defaults to basePath or current path without product. */
  allHref?: string;
  allLabel?: string;
}) {
  const pathname = usePathname();
  const search = useSearchParams();

  function hrefFor(productId: string | null) {
    if (basePath) {
      return productId ? `${basePath}/${productId}` : basePath;
    }
    const params = new URLSearchParams(search.toString());
    if (productId) params.set("product", productId);
    else params.delete("product");
    const q = params.toString();
    return q ? `${pathname}?${q}` : pathname;
  }

  const current = activeId ?? search.get("product");

  return (
    <div className="mb-4 flex flex-wrap gap-1.5 border-b border-[var(--border)] pb-3">
      <Link
        href={allHref ?? hrefFor(null)}
        className={cn(
          "rounded-md px-3 py-1.5 text-sm transition-colors",
          !current
            ? "bg-[var(--accent)] text-white"
            : "bg-white text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-ink)]",
        )}
      >
        {allLabel}
      </Link>
      {products.map((p) => (
        <Link
          key={p.id}
          href={hrefFor(p.id)}
          className={cn(
            "rounded-md px-3 py-1.5 text-sm transition-colors",
            current === p.id
              ? "bg-[var(--accent)] text-white"
              : "bg-white text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-ink)]",
          )}
        >
          {p.name}
          <span className="ml-1 opacity-70">({p.code})</span>
        </Link>
      ))}
    </div>
  );
}

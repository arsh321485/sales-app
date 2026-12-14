import Link from "next/link";
import { withParams, type ScopeProduct } from "@/lib/admin-stats";

export function StatLink({
  label,
  value,
  href,
  hint,
  tone = "blue",
}: {
  label: string;
  value: string | number;
  href: string;
  hint?: string;
  tone?: "blue" | "orange" | "green" | "red";
}) {
  const color =
    tone === "orange"
      ? "text-[var(--orange)]"
      : tone === "green"
        ? "text-emerald-700"
        : tone === "red"
          ? "text-[var(--red-flag)]"
          : "text-[var(--blue)]";
  return (
    <Link
      href={href}
      className="group block rounded-md border border-[#E7E2E3] bg-white p-4 transition-colors hover:border-[var(--blue)] hover:shadow-sm"
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-[#7A7275]">
        {label}
      </p>
      <p
        className={`mt-1 text-3xl font-bold ${color}`}
        style={{ fontStretch: "118%" }}
      >
        {value}
      </p>
      {hint ? <p className="mt-1 text-xs text-[#7A7275]">{hint}</p> : null}
      <p className="mt-2 text-xs font-semibold text-[var(--blue)] opacity-0 transition-opacity group-hover:opacity-100">
        Open →
      </p>
    </Link>
  );
}

export function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-md border border-[#E7E2E3] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">{title}</h2>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Chips that switch ?product= — product admins only see assigned products. */
export function ProductSelector({
  basePath,
  products,
  selectedId,
  allLabel,
  extraParams,
}: {
  basePath: string;
  products: ScopeProduct[];
  selectedId: string | null;
  allLabel: string;
  extraParams?: Record<string, string | null | undefined>;
}) {
  if (products.length <= 1 && !selectedId) {
    // Single product: still show context, no selector needed
    if (products.length === 1) {
      return (
        <p className="text-sm text-[#5C5557]">
          Product: <strong>{products[0].label}</strong>
        </p>
      );
    }
    return null;
  }
  const chip = (active: boolean) =>
    active
      ? "rounded-full bg-[#E7E2E3] px-3 py-1.5 text-sm font-semibold text-[var(--ink)] ring-1 ring-[#C9C2C4]"
      : "rounded-full border border-[#D4CDCF] bg-white px-3 py-1.5 text-sm font-medium text-[#5C5557] hover:border-[var(--ink)]";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold text-[#5C5557]">Product</span>
      <Link
        href={withParams(basePath, { ...extraParams, product: null })}
        className={chip(!selectedId)}
      >
        {allLabel}
      </Link>
      {products.map((p) => (
        <Link
          key={p.id}
          href={withParams(basePath, { ...extraParams, product: p.id })}
          className={chip(selectedId === p.id)}
        >
          {p.code} · {p.label}
        </Link>
      ))}
    </div>
  );
}

export function Pill({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "ok" | "warn" | "danger";
}) {
  const tones = {
    neutral: "bg-[#F3EFF0] text-[#5C5557]",
    ok: "bg-emerald-50 text-emerald-800",
    warn: "bg-[#FEF3DD] text-[#8A5A00]",
    danger: "bg-rose-50 text-rose-800",
  } as const;
  return (
    <span
      className={`inline-flex items-center rounded-[3px] px-2 py-0.5 text-xs font-semibold ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

export function EmptyNote({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-[#5C5557]">{children}</p>;
}

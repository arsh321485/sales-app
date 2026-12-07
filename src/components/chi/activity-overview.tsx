import Link from "next/link";
import {
  withParams,
  type ActivityTotals,
  type ProductCompare,
  type SellerStat,
} from "@/lib/admin-stats";
import { Pill, StatLink } from "@/components/chi/admin-ui";

export function ActivityOverview({
  totals,
  periodLabel,
  productId,
  period,
}: {
  totals: ActivityTotals;
  periodLabel: string;
  productId?: string | null;
  period: "today" | "week";
}) {
  const perf = (extra?: Record<string, string>) =>
    withParams("/admin/performance", { product: productId, period, ...extra });
  const sellers = (view: string) =>
    withParams("/admin/sellers", { product: productId, view });

  const cards: Array<{
    label: string;
    value: string | number;
    href: string;
    hint?: string;
    tone?: "blue" | "orange" | "green" | "red";
  }> = [
    {
      label: "Sellers checked in",
      value: totals.checkedIn,
      href: sellers("checked-in"),
      hint: `of ${totals.sellers} sellers`,
      tone: "green",
    },
    {
      label: "Not checked in",
      value: totals.notCheckedIn,
      href: sellers("not-checked-in"),
      tone: totals.notCheckedIn ? "red" : "blue",
    },
    {
      label: "Tasks completed",
      value: `${totals.tasksDone}/${totals.tasksTotal}`,
      href: perf({ focus: "tasks" }),
      hint: "Day-plan tasks",
    },
    {
      label: "Prospects worked",
      value: totals.prospects,
      href: perf({ focus: "prospects" }),
    },
    {
      label: "Calls completed",
      value: totals.calls,
      href: perf({ focus: "calls" }),
      hint: "Discovery",
    },
    {
      label: "Demos completed",
      value: totals.demos,
      href: perf({ focus: "demos" }),
    },
    {
      label: "Sign ups",
      value: totals.signups,
      href: perf({ focus: "signups" }),
      tone: "orange",
    },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-[#5C5557]">{periodLabel}</p>
        <div className="flex gap-2 text-sm">
          <Link
            href={withParams("/admin/performance", { product: productId, period: "today" })}
            className="font-semibold text-[var(--blue)] hover:underline"
          >
            Daily
          </Link>
          <span className="text-[#C9C2C4]">·</span>
          <Link
            href={withParams("/admin/performance", { product: productId, period: "week" })}
            className="font-semibold text-[var(--blue)] hover:underline"
          >
            Weekly
          </Link>
        </div>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <StatLink key={c.label} {...c} />
        ))}
      </div>
    </div>
  );
}

export function SellerPerformanceTable({
  rows,
  period,
  focus,
  showProducts = true,
}: {
  rows: SellerStat[];
  period: "today" | "week";
  focus?: string | null;
  showProducts?: boolean;
}) {
  const hi = (key: string) =>
    focus === key ? "bg-[#FEF3DD] font-bold" : "";
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="text-[11px] uppercase tracking-wide text-[#7A7275]">
          <tr>
            <th className="pb-2 pr-3">Seller</th>
            {showProducts ? <th className="pb-2 pr-3">Products</th> : null}
            <th className="pb-2 pr-3">Check-in</th>
            <th className={`pb-2 pr-3 ${hi("tasks")}`}>Tasks</th>
            <th className={`pb-2 pr-3 ${hi("prospects")}`}>Prospects</th>
            <th className={`pb-2 pr-3 ${hi("calls")}`}>Calls</th>
            <th className={`pb-2 pr-3 ${hi("demos")}`}>Demos</th>
            <th className={`pb-2 ${hi("signups")}`}>Sign ups</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F0E8EA]">
          {rows.length === 0 ? (
            <tr>
              <td colSpan={8} className="py-6 text-center text-[#5C5557]">
                No sellers in this view yet.
              </td>
            </tr>
          ) : (
            rows.map((r) => {
              const m = r[period];
              return (
                <tr key={r.id} className="align-top">
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold">{r.name}</p>
                    <p className="text-xs text-[#7A7275]">{r.email}</p>
                  </td>
                  {showProducts ? (
                    <td className="py-2.5 pr-3 text-[#5C5557]">
                      {r.products.join(", ") || "—"}
                    </td>
                  ) : null}
                  <td className="py-2.5 pr-3">
                    {r.checkedInToday ? (
                      <Pill tone="ok">Checked in</Pill>
                    ) : (
                      <Pill tone="warn">Not yet</Pill>
                    )}
                  </td>
                  <td className={`py-2.5 pr-3 tabular-nums ${hi("tasks")}`}>
                    {m.tasksDone}/{m.tasksTotal}
                  </td>
                  <td className={`py-2.5 pr-3 tabular-nums ${hi("prospects")}`}>
                    {m.prospects}
                  </td>
                  <td className={`py-2.5 pr-3 tabular-nums ${hi("calls")}`}>{m.calls}</td>
                  <td className={`py-2.5 pr-3 tabular-nums ${hi("demos")}`}>{m.demos}</td>
                  <td className={`py-2.5 tabular-nums ${hi("signups")}`}>{m.signups}</td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

export function PlanProgress({ rows }: { rows: SellerStat[] }) {
  if (!rows.length) {
    return <p className="text-sm text-[#5C5557]">No sellers yet.</p>;
  }
  return (
    <ul className="space-y-3">
      {rows.map((r) => {
        const { tasksDone, tasksTotal } = r.today;
        const pct = tasksTotal ? Math.round((tasksDone / tasksTotal) * 100) : 0;
        return (
          <li key={r.id}>
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="font-semibold">
                {r.name}
                <span className="ml-2 font-normal text-[#7A7275]">
                  {r.checkedInToday ? "checked in" : "not checked in"}
                </span>
              </span>
              <span className="tabular-nums text-[#5C5557]">
                {tasksTotal ? `${tasksDone}/${tasksTotal} tasks · ${pct}%` : "No plan today"}
              </span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#F0E8EA]">
              <div
                className="h-full rounded-full bg-[var(--orange)]"
                style={{ width: `${pct}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function ProductCompareTable({ rows }: { rows: ProductCompare[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[820px] text-left text-sm">
        <thead className="text-[11px] uppercase tracking-wide text-[#7A7275]">
          <tr>
            <th className="pb-2 pr-3">Product</th>
            <th className="pb-2 pr-3">Sellers</th>
            <th className="pb-2 pr-3">Certified</th>
            <th className="pb-2 pr-3">Prospects</th>
            <th className="pb-2 pr-3">Clients</th>
            <th className="pb-2 pr-3">Worked (wk)</th>
            <th className="pb-2 pr-3">Calls (wk)</th>
            <th className="pb-2 pr-3">Demos (wk)</th>
            <th className="pb-2 pr-3">Sign ups (wk)</th>
            <th className="pb-2">Campaigns</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F0E8EA]">
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="py-2.5 pr-3">
                <Link
                  href={withParams("/admin/products", { product: r.id })}
                  className="font-semibold text-[var(--blue)] hover:underline"
                >
                  {r.code} · {r.label}
                </Link>
              </td>
              <td className="py-2.5 pr-3 tabular-nums">{r.sellers}</td>
              <td className="py-2.5 pr-3 tabular-nums">{r.certified}</td>
              <td className="py-2.5 pr-3 tabular-nums">{r.prospects}</td>
              <td className="py-2.5 pr-3 tabular-nums">{r.clients}</td>
              <td className="py-2.5 pr-3 tabular-nums">{r.worked}</td>
              <td className="py-2.5 pr-3 tabular-nums">{r.calls}</td>
              <td className="py-2.5 pr-3 tabular-nums">{r.demos}</td>
              <td className="py-2.5 pr-3 tabular-nums">{r.signups}</td>
              <td className="py-2.5 tabular-nums">{r.campaigns}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

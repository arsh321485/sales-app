import {
  endOfDay,
  endOfISOWeek,
  format,
  startOfDay,
  startOfISOWeek,
} from "date-fns";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { SessionUser } from "@/lib/auth";
import { isSuperAdminRole } from "@/lib/customerchi";
import { managerProductIds } from "@/lib/admin-scope";

export const NONE_ID = "000000000000000000000000";
export const SELLER_ROLES = ["Seller", "SalesMember"];

export type ScopeProduct = {
  id: string;
  code: string;
  name: string;
  label: string;
};

export type AdminScope = {
  isSuper: boolean;
  /** Every product this admin may see */
  allIds: string[];
  products: ScopeProduct[];
  /** ?product= selection (null = all in scope) */
  selectedId: string | null;
  /** Product ids to query with */
  productIds: string[];
  /** Super admin looking at everything (no product filter) */
  platformWide: boolean;
};

export async function resolveScope(
  user: SessionUser,
  productParam?: string | null,
): Promise<AdminScope> {
  const isSuper = isSuperAdminRole(user.role);
  const allIds = await managerProductIds(user);
  const rows = allIds.length
    ? await prisma.product.findMany({
        where: { id: { in: allIds }, isActive: true },
        orderBy: { name: "asc" },
        select: { id: true, code: true, name: true, slug: true },
      })
    : [];
  const products: ScopeProduct[] = rows.map((p) => ({
    id: p.id,
    code: p.code,
    name: p.name,
    label: p.slug || p.name,
  }));
  const selectedId =
    productParam && products.some((p) => p.id === productParam)
      ? productParam
      : null;
  const productIds = selectedId ? [selectedId] : products.map((p) => p.id);
  return {
    isSuper,
    allIds: products.map((p) => p.id),
    products,
    selectedId,
    productIds: productIds.length ? productIds : [NONE_ID],
    platformWide: isSuper && !selectedId,
  };
}

export function sellerWhere(
  scope: AdminScope,
  opts: { includeInactive?: boolean } = {},
): Prisma.UserWhereInput {
  const where: Prisma.UserWhereInput = {
    role: { in: SELLER_ROLES },
    ...(opts.includeInactive ? {} : { isActive: true }),
  };
  if (!scope.platformWide) {
    where.certifications = {
      some: { productId: { in: scope.productIds } },
    };
  }
  return where;
}

export function prospectOrgWhere(
  scope: AdminScope,
): Prisma.OrganizationWhereInput {
  if (scope.platformWide) return { isDeleted: false };
  return {
    isDeleted: false,
    leads: {
      some: { isDeleted: false, productId: { in: scope.productIds } },
    },
  };
}

export function clientWhere(scope: AdminScope): Prisma.ClientWhereInput {
  if (scope.platformWide) return { isDeleted: false };
  return { isDeleted: false, productId: { in: scope.productIds } };
}

export type Metrics = {
  tasksDone: number;
  tasksTotal: number;
  prospects: number;
  calls: number;
  demos: number;
  signups: number;
};

const emptyMetrics = (): Metrics => ({
  tasksDone: 0,
  tasksTotal: 0,
  prospects: 0,
  calls: 0,
  demos: 0,
  signups: 0,
});

export type SellerStat = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  kyuStatus: string;
  products: string[];
  checkedInToday: boolean;
  today: Metrics;
  week: Metrics;
};

type SellerInput = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  kyuStatus: string;
  certifications?: Array<{ product: { code: string } }>;
};

export function dayRange(at = new Date()) {
  return { start: startOfDay(at), end: endOfDay(at) };
}

export function weekRange(at = new Date()) {
  return { start: startOfISOWeek(at), end: endOfISOWeek(at) };
}

export async function sellerStats(
  sellers: SellerInput[],
  productIds: string[],
  at = new Date(),
): Promise<SellerStat[]> {
  if (!sellers.length) return [];
  const ids = sellers.map((s) => s.id);
  const today = dayRange(at);
  const week = weekRange(at);
  const dayKey = format(at, "yyyy-MM-dd");
  const weekStartKey = format(week.start, "yyyy-MM-dd");
  const weekEndKey = format(week.end, "yyyy-MM-dd");

  const [checkIns, tasks, leads, deliverables] = await Promise.all([
    prisma.checkIn.findMany({
      where: { userId: { in: ids }, day: dayKey },
      select: { userId: true },
    }),
    prisma.sellerDayTask.findMany({
      where: {
        sellerId: { in: ids },
        day: { gte: weekStartKey, lte: weekEndKey },
        status: { not: "cancelled" },
      },
      select: { sellerId: true, day: true, status: true },
    }),
    prisma.lead.findMany({
      where: {
        ownerId: { in: ids },
        isDeleted: false,
        productId: { in: productIds },
        updatedAt: { gte: week.start, lte: week.end },
      },
      select: { ownerId: true, updatedAt: true },
    }),
    prisma.deliverable.findMany({
      where: {
        sellerId: { in: ids },
        productId: { in: productIds },
        createdAt: { gte: week.start, lte: week.end },
      },
      select: { sellerId: true, type: true, createdAt: true },
    }),
  ]);

  const checked = new Set(checkIns.map((c) => c.userId));
  const map = new Map<string, { today: Metrics; week: Metrics }>();
  for (const id of ids) {
    map.set(id, { today: emptyMetrics(), week: emptyMetrics() });
  }

  for (const t of tasks) {
    const m = map.get(t.sellerId);
    if (!m) continue;
    m.week.tasksTotal++;
    if (t.status === "done") m.week.tasksDone++;
    if (t.day === dayKey) {
      m.today.tasksTotal++;
      if (t.status === "done") m.today.tasksDone++;
    }
  }
  for (const l of leads) {
    if (!l.ownerId) continue;
    const m = map.get(l.ownerId);
    if (!m) continue;
    m.week.prospects++;
    if (l.updatedAt >= today.start && l.updatedAt <= today.end) m.today.prospects++;
  }
  for (const d of deliverables) {
    const m = map.get(d.sellerId);
    if (!m) continue;
    const key =
      d.type === "discovery_call"
        ? "calls"
        : d.type === "demo"
          ? "demos"
          : d.type === "signup"
            ? "signups"
            : null;
    if (!key) continue;
    m.week[key]++;
    if (d.createdAt >= today.start && d.createdAt <= today.end) m.today[key]++;
  }

  return sellers.map((s) => {
    const m = map.get(s.id)!;
    return {
      id: s.id,
      name: s.name,
      email: s.email,
      isActive: s.isActive,
      kyuStatus: s.kyuStatus,
      products: [
        ...new Set((s.certifications ?? []).map((c) => c.product.code)),
      ],
      checkedInToday: checked.has(s.id),
      today: m.today,
      week: m.week,
    };
  });
}

export type ActivityTotals = Metrics & {
  sellers: number;
  checkedIn: number;
  notCheckedIn: number;
};

export function sumSellerStats(
  rows: SellerStat[],
  period: "today" | "week",
): ActivityTotals {
  const total: ActivityTotals = {
    ...emptyMetrics(),
    sellers: rows.length,
    checkedIn: rows.filter((r) => r.checkedInToday).length,
    notCheckedIn: rows.filter((r) => !r.checkedInToday).length,
  };
  for (const r of rows) {
    const m = r[period];
    total.tasksDone += m.tasksDone;
    total.tasksTotal += m.tasksTotal;
    total.prospects += m.prospects;
    total.calls += m.calls;
    total.demos += m.demos;
    total.signups += m.signups;
  }
  return total;
}

export type ScopeTotals = {
  sellers: number;
  products: number;
  prospects: number;
  clients: number;
  kyuQueue: number;
  payoutsWaiting: number;
  deliverablesOpen: number;
};

export async function scopeTotals(scope: AdminScope): Promise<ScopeTotals> {
  const sellerFilter = sellerWhere(scope, { includeInactive: false });
  const [sellers, prospects, clients, kyuQueue, payoutsWaiting, deliverablesOpen] =
    await Promise.all([
      prisma.user.count({ where: sellerFilter }),
      prisma.organization.count({ where: prospectOrgWhere(scope) }),
      prisma.client.count({ where: clientWhere(scope) }),
      prisma.user.count({
        where: {
          ...sellerWhere(scope, { includeInactive: true }),
          kyuStatus: { in: ["submitted", "under_review"] },
        },
      }),
      prisma.deliverable.count({
        where: {
          productId: { in: scope.productIds },
          status: { in: ["approved", "on_hold_kyu"] },
        },
      }),
      prisma.deliverable.count({
        where: {
          productId: { in: scope.productIds },
          status: { in: ["in_review", "on_hold_kyu"] },
        },
      }),
    ]);

  return {
    sellers,
    products: scope.products.filter(
      (p) => !scope.selectedId || p.id === scope.selectedId,
    ).length,
    prospects,
    clients,
    kyuQueue,
    payoutsWaiting,
    deliverablesOpen,
  };
}

export type ProductCompare = {
  id: string;
  code: string;
  label: string;
  sellers: number;
  certified: number;
  prospects: number;
  clients: number;
  worked: number;
  calls: number;
  demos: number;
  signups: number;
  campaigns: number;
  kitItems: number;
  modules: number;
};

export async function productComparison(
  products: ScopeProduct[],
  at = new Date(),
): Promise<ProductCompare[]> {
  if (!products.length) return [];
  const ids = products.map((p) => p.id);
  const week = weekRange(at);

  const [certs, leads, workedLeads, clients, deliverables, campaigns, kit, modules] =
    await Promise.all([
      prisma.sellerCertification.findMany({
        where: {
          productId: { in: ids },
          user: { isActive: true, role: { in: SELLER_ROLES } },
        },
        select: { productId: true, status: true },
      }),
      prisma.lead.findMany({
        where: { productId: { in: ids }, isDeleted: false, workList: "Prospect" },
        select: { productId: true },
      }),
      prisma.lead.findMany({
        where: {
          productId: { in: ids },
          isDeleted: false,
          updatedAt: { gte: week.start, lte: week.end },
        },
        select: { productId: true },
      }),
      prisma.client.findMany({
        where: { productId: { in: ids }, isDeleted: false },
        select: { productId: true },
      }),
      prisma.deliverable.findMany({
        where: {
          productId: { in: ids },
          createdAt: { gte: week.start, lte: week.end },
        },
        select: { productId: true, type: true },
      }),
      prisma.campaign.findMany({
        where: { productId: { in: ids }, status: "Active" },
        select: { productId: true },
      }),
      prisma.salesResource.findMany({
        where: { productId: { in: ids }, isActive: true },
        select: { productId: true },
      }),
      prisma.trainingModule.findMany({
        where: { productId: { in: ids } },
        select: { productId: true },
      }),
    ]);

  const rows = new Map<string, ProductCompare>(
    products.map((p) => [
      p.id,
      {
        id: p.id,
        code: p.code,
        label: p.label,
        sellers: 0,
        certified: 0,
        prospects: 0,
        clients: 0,
        worked: 0,
        calls: 0,
        demos: 0,
        signups: 0,
        campaigns: 0,
        kitItems: 0,
        modules: 0,
      },
    ]),
  );
  const bump = (id: string | null, key: keyof ProductCompare) => {
    if (!id) return;
    const row = rows.get(id);
    if (row) (row[key] as number)++;
  };
  for (const c of certs) {
    bump(c.productId, "sellers");
    if (c.status === "certified") bump(c.productId, "certified");
  }
  for (const l of leads) bump(l.productId, "prospects");
  for (const l of workedLeads) bump(l.productId, "worked");
  for (const c of clients) bump(c.productId, "clients");
  for (const d of deliverables) {
    if (d.type === "discovery_call") bump(d.productId, "calls");
    if (d.type === "demo") bump(d.productId, "demos");
    if (d.type === "signup") bump(d.productId, "signups");
  }
  for (const c of campaigns) bump(c.productId, "campaigns");
  for (const k of kit) bump(k.productId, "kitItems");
  for (const m of modules) bump(m.productId, "modules");

  return products.map((p) => rows.get(p.id)!);
}

/** Build `/path?product=<id>` style links preserving other params. */
export function withParams(
  path: string,
  params: Record<string, string | null | undefined>,
): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v) q.set(k, v);
  }
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}

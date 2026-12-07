import { format } from "date-fns";
import { prisma } from "@/lib/db";
import { localDayKey, CYCLE_STEPS } from "@/lib/customerchi";
import { postSlackDaily, type DailyCardPayload } from "./slack";

/** Build today's daily card without posting (used by preview + post). */
export async function buildSlackDailyPayload(): Promise<DailyCardPayload> {
  const day = localDayKey();
  const [checkedIn, sellersTotal, goals, overdue, hotLeads] = await Promise.all([
    prisma.checkIn.count({ where: { day, checkedOutAt: null } }),
    prisma.user.count({
      where: { role: { in: ["Seller", "SalesMember"] }, isActive: true },
    }),
    prisma.sellerGoal.findMany({ where: { isActive: true }, take: 12 }),
    prisma.followUp.findMany({
      where: { status: "Pending", dueAt: { lt: new Date() } },
      include: {
        lead: { include: { organization: true, owner: true } },
      },
      take: 8,
    }),
    prisma.lead.findMany({
      where: {
        isDeleted: false,
        cycleStep: { in: ["2_discovery", "3_demo", "4_proposal"] },
      },
      include: { organization: true, owner: true },
      orderBy: { updatedAt: "desc" },
      take: 8,
    }),
  ]);

  return {
    dateLabel: format(new Date(), "EEE d MMM yyyy"),
    sellersCheckedIn: checkedIn,
    sellersTotal,
    goals: goals.map((g) => ({
      name: g.name,
      progress: `target ${g.target}/${g.period}`,
    })),
    redFlags: overdue.map((f) => ({
      title: f.lead.organization.orgName,
      detail: `Follow-up overdue · ${f.lead.owner?.name ?? "unassigned"}`,
    })),
    topLeads: hotLeads.map((l) => ({
      company: l.organization.orgName,
      step: CYCLE_STEPS.find((s) => s.id === l.cycleStep)?.label ?? l.cycleStep,
      seller: l.owner?.name ?? undefined,
    })),
  };
}

export async function buildAndPostSlackDaily() {
  const payload = await buildSlackDailyPayload();
  const result = await postSlackDaily(payload);
  await prisma.auditLog.create({
    data: {
      action: result.ok ? "slack_daily_posted" : "slack_daily_failed",
      detail: result.ok
        ? `checkedIn=${payload.sellersCheckedIn}`
        : result.error,
    },
  });
  return { result, payload };
}

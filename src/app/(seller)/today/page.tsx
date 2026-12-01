import Link from "next/link";
import { format, getISOWeek, startOfISOWeek } from "date-fns";
import { prisma } from "@/lib/db";
import { requireCheckedIn } from "@/lib/auth";
import { localDayKey } from "@/lib/customerchi";
import {
  countSellerMetric,
  metricLabel,
  periodRange,
  stepLabel,
} from "@/lib/seller-progress";
import { TodayTaskToggle } from "@/components/chi/today-task-toggle";

export const dynamic = "force-dynamic";

export default async function TodayPage() {
  const user = await requireCheckedIn();
  const now = new Date();
  const day = localDayKey(now);
  const dayRange = periodRange("day", now);
  const weekRange = periodRange("week", now);

  const [
    meetings,
    demos,
    overdueFollowUps,
    deliverables,
    flags,
    dayTasks,
    goals,
  ] = await Promise.all([
    prisma.meeting.findMany({
      where: {
        scheduledAt: { gte: dayRange.start, lte: dayRange.end },
        OR: [{ ownerId: user.id }, { lead: { ownerId: user.id } }],
      },
      include: {
        lead: { include: { organization: true, contact: true } },
      },
      orderBy: { scheduledAt: "asc" },
      take: 20,
    }),
    prisma.demo.findMany({
      where: {
        scheduledAt: { gte: dayRange.start, lte: dayRange.end },
        OR: [{ ownerId: user.id }, { lead: { ownerId: user.id } }],
      },
      include: {
        lead: { include: { organization: true, contact: true } },
      },
      orderBy: { scheduledAt: "asc" },
      take: 20,
    }),
    prisma.followUp.findMany({
      where: {
        status: "Pending",
        dueAt: { lt: dayRange.start },
        lead: { ownerId: user.id, isDeleted: false },
      },
      include: { lead: { include: { organization: true } } },
      take: 8,
    }),
    prisma.deliverable.findMany({
      where: {
        sellerId: user.id,
        createdAt: { gte: startOfISOWeek(now) },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.notification.findMany({
      where: { userId: user.id, isRead: false, priority: "High" },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.sellerDayTask.findMany({
      where: { sellerId: user.id, day, status: { not: "cancelled" } },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.sellerGoal.findMany({
      where: {
        isActive: true,
        OR: [{ sellerId: null }, { sellerId: user.id }],
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const leadIds = dayTasks.map((t) => t.leadId).filter(Boolean) as string[];
  const taskLeads =
    leadIds.length > 0
      ? await prisma.lead.findMany({
          where: { id: { in: leadIds } },
          include: { organization: { select: { orgName: true } } },
        })
      : [];
  const leadMap = new Map(taskLeads.map((l) => [l.id, l]));

  const dayGoals = goals.filter((g) => g.period === "day");
  const weekGoals = goals.filter((g) => g.period === "week");

  const dayGoalProgress = await Promise.all(
    dayGoals.map(async (g) => ({
      ...g,
      current: await countSellerMetric(
        user.id,
        g.metric,
        dayRange.start,
        dayRange.end,
        g.productId,
      ),
    })),
  );

  const weekGoalProgress = await Promise.all(
    weekGoals.map(async (g) => ({
      ...g,
      current: await countSellerMetric(
        user.id,
        g.metric,
        weekRange.start,
        weekRange.end,
        g.productId,
      ),
    })),
  );

  const taskProgress = await Promise.all(
    dayTasks.map(async (t) => {
      let current = t.status === "done" ? t.target : 0;
      if (t.metric && t.status !== "done") {
        current = await countSellerMetric(
          user.id,
          t.metric,
          dayRange.start,
          dayRange.end,
          t.productId,
        );
      }
      return { ...t, current };
    }),
  );

  const calls = [
    ...meetings.map((m) => ({
      id: m.id,
      kind: "Discovery call" as const,
      at: m.scheduledAt,
      status: m.status,
      company: m.lead.organization.orgName,
      person: m.lead.contact?.fullName ?? null,
      href: `/work?lead=${m.leadId}`,
      redFlag: overdueFollowUps.some((f) => f.leadId === m.leadId),
    })),
    ...demos.map((d) => ({
      id: d.id,
      kind: "Demo" as const,
      at: d.scheduledAt,
      status: d.status,
      company: d.lead.organization.orgName,
      person: d.lead.contact?.fullName ?? null,
      href: `/work?lead=${d.leadId}`,
      redFlag: false,
    })),
  ].sort((a, b) => (a.at?.getTime() ?? 0) - (b.at?.getTime() ?? 0));

  const approved = deliverables
    .filter((d) => d.status === "approved" || d.status === "paid")
    .reduce((s, d) => s + d.amountUsd, 0);
  const inReview = deliverables
    .filter((d) => d.status === "submitted" || d.status === "in_review")
    .reduce((s, d) => s + d.amountUsd, 0);
  const onHold = deliverables
    .filter((d) => d.status === "on_hold_kyu")
    .reduce((s, d) => s + d.amountUsd, 0);
  const redFlagCount = overdueFollowUps.length + flags.length;

  const planItems =
    taskProgress.length > 0
      ? taskProgress.map((t) => {
          const lead = t.leadId ? leadMap.get(t.leadId) : null;
          return {
            key: t.id,
            title: t.title,
            step: stepLabel(t.step),
            current: Math.min(t.current, t.target),
            target: t.target,
            done: t.status === "done" || t.current >= t.target,
            href: t.leadId ? `/work?lead=${t.leadId}` : "/work",
            orgName: lead?.organization.orgName ?? null,
            notes: t.notes,
            toggleId: t.id,
            toggleStatus: t.status,
          };
        })
      : dayGoalProgress.map((g) => ({
          key: g.id,
          title: g.name,
          step: metricLabel(g.metric),
          current: Math.min(g.current, g.target),
          target: g.target,
          done: g.current >= g.target,
          href: "/work",
          orgName: null as string | null,
          notes: null as string | null,
          toggleId: null as string | null,
          toggleStatus: null as string | null,
        }));

  return (
    <div className="space-y-6">
      <div>
        <h1
          className="text-[clamp(28px,3.5vw,36px)] font-bold leading-[1.1]"
          style={{ fontStretch: "118%" }}
        >
          Today
        </h1>
        <p className="mt-1 text-[15px] text-[#5C5557]">
          {format(now, "EEEE d MMMM")} · Week {getISOWeek(now)}
          {user.lastCheckInAt
            ? ` · checked in at ${format(new Date(user.lastCheckInAt), "HH:mm")}`
            : null}
        </p>
      </div>

      {redFlagCount > 0 ? (
        <div className="space-y-2">
          {overdueFollowUps.map((f) => (
            <div key={f.id} className="chi-flag">
              Red flag · Follow-up overdue — {f.lead.organization.orgName}
            </div>
          ))}
          {flags.map((n) => (
            <div key={n.id} className="chi-flag">
              {n.title}
            </div>
          ))}
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <section className="rounded-md border border-[#E7E2E3] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-bold">My calls today</h2>
            <span className="text-sm text-[#5C5557]">
              {calls.length} Zoom call{calls.length === 1 ? "" : "s"}
              {redFlagCount > 0 ? ` · ${redFlagCount} red flag` : ""}
            </span>
          </div>
          {calls.length === 0 ? (
            <p className="mt-5 text-sm text-[#5C5557]">No calls scheduled today.</p>
          ) : (
            <ul className="mt-4 divide-y divide-[#F0E8EA]">
              {calls.map((c) => (
                <li
                  key={`${c.kind}-${c.id}`}
                  className="flex flex-wrap items-start justify-between gap-3 py-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#5C5557]">
                      {c.at ? format(c.at, "HH:mm") : "—"}
                      {c.at
                        ? ` to ${format(new Date(c.at.getTime() + 30 * 60000), "HH:mm")}`
                        : null}
                    </p>
                    <p className="mt-1 text-lg font-semibold">{c.company}</p>
                    <p className="text-sm text-[#5C5557]">
                      {[c.person, c.kind].filter(Boolean).join(" · ")}
                    </p>
                    {c.redFlag ? (
                      <p className="mt-1 text-sm font-semibold text-[var(--red-flag)]">
                        Red flag · notes overdue
                      </p>
                    ) : null}
                  </div>
                  <Link
                    href={c.href}
                    className="lp-btn lp-btn-ghost !min-h-9 !px-3 text-sm"
                  >
                    Open
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-5">
          <section className="rounded-md border border-[#E7E2E3] bg-white p-5 sm:p-6">
            <h2 className="text-xl font-bold">Today&apos;s plan</h2>
            <p className="mt-1 text-sm text-[#5C5557]">
              {taskProgress.length
                ? "Assigned by your admin"
                : dayGoalProgress.length
                  ? "From active day goals"
                  : "No plan assigned yet — ask your product admin"}
            </p>
            {planItems.length === 0 ? (
              <p className="mt-4 text-sm text-[#5C5557]">
                Nothing scheduled for {day}. Your admin sets this under{" "}
                <strong>Day plans</strong>.
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {planItems.map((p) => (
                  <li
                    key={p.key}
                    className="rounded-[3px] border border-[#F0E8EA] px-3 py-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="font-semibold text-[var(--ink)]">
                        {p.done ? "✓ " : ""}
                        {p.title}
                      </div>
                      {p.toggleId ? (
                        <TodayTaskToggle
                          id={p.toggleId}
                          status={p.toggleStatus || "open"}
                        />
                      ) : null}
                    </div>
                    {p.orgName ? (
                      <p className="mt-1 text-sm text-[#5C5557]">{p.orgName}</p>
                    ) : null}
                    {p.notes ? (
                      <p className="mt-1 text-sm text-[#5C5557]">{p.notes}</p>
                    ) : null}
                    <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-sm text-[#5C5557]">
                      <span>{p.step}</span>
                      <span className="tabular-nums">
                        {p.current} of {p.target}
                      </span>
                    </div>
                    <Link
                      href={p.href}
                      className="mt-2 inline-flex text-sm font-semibold text-[var(--blue)]"
                    >
                      Open work
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-md border border-[#E7E2E3] bg-white p-5 sm:p-6">
            <h2 className="text-xl font-bold">This week&apos;s goals</h2>
            {weekGoalProgress.length === 0 ? (
              <p className="mt-4 text-sm text-[#5C5557]">
                No week goals set yet.
              </p>
            ) : (
              <ul className="mt-4 space-y-2 text-sm">
                {weekGoalProgress.map((g) => (
                  <li key={g.id} className="flex justify-between gap-3">
                    <span className="text-[#5C5557]">{g.name}</span>
                    <span className="font-semibold tabular-nums">
                      {Math.min(g.current, g.target)} / {g.target}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-md border border-[#F3DDB0] bg-[#FEF3DD] p-5 sm:p-6">
            <h2 className="text-xl font-bold">Earnings this week</h2>
            <p
              className="mt-2 text-4xl font-bold text-[#C24E14]"
              style={{ fontStretch: "118%" }}
            >
              ${(approved + inReview + onHold).toFixed(0)}
            </p>
            <p className="mt-2 text-sm text-[#5C5557]">
              ${approved.toFixed(0)} approved
              {onHold > 0 ? ` · $${onHold.toFixed(0)} on hold (KYU)` : ""}
            </p>
            <p className="text-sm text-[#5C5557]">
              ${inReview.toFixed(0)} in review
            </p>
            <Link
              href="/earnings"
              className="mt-3 inline-flex font-semibold text-[var(--blue)]"
            >
              View earnings
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}

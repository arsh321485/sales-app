import { prisma } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/auth";
import { slackConfigured } from "@/lib/integrations/slack";
import { buildSlackDailyPayload } from "@/lib/integrations/slack-daily";
import { AdminShell } from "@/components/chi/admin-shell";
import { EmptyNote, Pill, Section } from "@/components/chi/admin-ui";
import { RunActionButton } from "@/components/chi/run-action-button";

export const dynamic = "force-dynamic";

export default async function AdminSlackPage() {
  await requireSuperAdmin();
  const configured = slackConfigured();

  const [payload, history] = await Promise.all([
    buildSlackDailyPayload(),
    prisma.auditLog.findMany({
      where: { action: { in: ["slack_daily_posted", "slack_daily_failed"] } },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  return (
    <AdminShell eyebrow="Super admin · Slack" title="Slack updates">
      <p className="text-[15px] text-[#5C5557]">
        The daily card tells the team who checked in, goal targets, overdue
        follow-ups and leads that need attention. It posts automatically each
        day and can be sent now.
      </p>

      <Section
        title="Connection"
        action={
          configured ? <Pill tone="ok">Connected</Pill> : <Pill tone="warn">Not configured</Pill>
        }
      >
        {configured ? (
          <p className="text-sm text-[#5C5557]">
            {process.env.SLACK_WEBHOOK_URL
              ? "Posting through an incoming webhook."
              : "Posting through the Slack bot token."}{" "}
            Scheduled daily at 17:00 (Dubai) via Vercel cron when{" "}
            <code className="text-xs">CRON_SECRET</code> is set.
          </p>
        ) : (
          <p className="text-sm text-[#5C5557]">
            Set <code className="text-xs">SLACK_WEBHOOK_URL</code> (or{" "}
            <code className="text-xs">SLACK_BOT_TOKEN</code> +{" "}
            <code className="text-xs">SLACK_CHANNEL_ID</code>) in the environment,
            then post a test card.
          </p>
        )}
        <div className="mt-4">
          <RunActionButton
            endpoint="/api/integrations/slack/daily"
            idleLabel="Post daily card now"
            busyLabel="Posting…"
            disabled={!configured}
            successText="Slack daily card posted."
          />
        </div>
      </Section>

      <Section title={`Preview · ${payload.dateLabel}`}>
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-[#7A7275]">
              Checked in
            </dt>
            <dd className="mt-1 text-2xl font-bold text-[var(--blue)]">
              {payload.sellersCheckedIn} / {payload.sellersTotal}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-[#7A7275]">
              Red flags
            </dt>
            <dd className="mt-1 text-2xl font-bold text-[var(--red-flag)]">
              {payload.redFlags.length}
            </dd>
          </div>
        </dl>
        <div className="mt-5 grid gap-5 md:grid-cols-3">
          <div>
            <h3 className="font-semibold">Goals</h3>
            <ul className="mt-2 space-y-1 text-sm text-[#5C5557]">
              {payload.goals.length ? (
                payload.goals.map((g, i) => (
                  <li key={i}>
                    {g.name}: <strong>{g.progress}</strong>
                  </li>
                ))
              ) : (
                <li>No goals configured.</li>
              )}
            </ul>
          </div>
          <div>
            <h3 className="font-semibold">Needs attention</h3>
            <ul className="mt-2 space-y-1 text-sm text-[#5C5557]">
              {payload.topLeads.length ? (
                payload.topLeads.map((l, i) => (
                  <li key={i}>
                    {l.company} · {l.step}
                    {l.seller ? ` · ${l.seller}` : ""}
                  </li>
                ))
              ) : (
                <li>No active leads flagged.</li>
              )}
            </ul>
          </div>
          <div>
            <h3 className="font-semibold">Flags</h3>
            <ul className="mt-2 space-y-1 text-sm text-[#5C5557]">
              {payload.redFlags.length ? (
                payload.redFlags.map((f, i) => (
                  <li key={i}>
                    {f.title}
                    {f.detail ? ` — ${f.detail}` : ""}
                  </li>
                ))
              ) : (
                <li>No red flags today.</li>
              )}
            </ul>
          </div>
        </div>
      </Section>

      <Section title="Recent posts">
        {history.length === 0 ? (
          <EmptyNote>Nothing posted yet.</EmptyNote>
        ) : (
          <ul className="space-y-2 text-sm">
            {history.map((h) => (
              <li
                key={h.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[3px] border border-[#F0E8EA] px-3 py-2"
              >
                <span>
                  {h.action === "slack_daily_posted" ? (
                    <Pill tone="ok">Posted</Pill>
                  ) : (
                    <Pill tone="danger">Failed</Pill>
                  )}{" "}
                  <span className="text-[#5C5557]">{h.detail}</span>
                </span>
                <span className="text-xs text-[#7A7275]">
                  {h.createdAt.toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </AdminShell>
  );
}

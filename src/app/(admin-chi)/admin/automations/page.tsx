import { prisma } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/auth";
import { integrationsStatus } from "@/lib/integrations/status";
import { AdminShell } from "@/components/chi/admin-shell";
import { Pill, Section } from "@/components/chi/admin-ui";
import { RunActionButton } from "@/components/chi/run-action-button";

export const dynamic = "force-dynamic";

type Automation = {
  key: string;
  name: string;
  trigger: string;
  detail: string;
  ready: boolean;
  lastRun?: { at: Date; note: string | null } | null;
  action?: {
    endpoint: string;
    label: string;
    result: "plain" | "reminders" | "buffer";
    text?: string;
  };
};

export default async function AdminAutomationsPage() {
  await requireSuperAdmin();
  const status = integrationsStatus();
  const cronReady = Boolean(process.env.CRON_SECRET?.trim());

  const [slackLast, reminderLast, payoutLast, assignLast] = await Promise.all([
    prisma.auditLog.findFirst({
      where: { action: { in: ["slack_daily_posted", "slack_daily_failed"] } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.auditLog.findFirst({
      where: { action: "checkin_reminder_sent" },
      orderBy: { createdAt: "desc" },
    }),
    prisma.payoutBatch.findFirst({ orderBy: { createdAt: "desc" } }),
    prisma.auditLog.findFirst({
      where: { action: { in: ["product_admin_assigned", "product_admin_unassigned"] } },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const automations: Automation[] = [
    {
      key: "checkin",
      name: "Daily check-in reminder",
      trigger: "Every day 10:00 Dubai (cron)",
      detail:
        "Notifies certified sellers who have not checked in yet so their day plan unlocks.",
      ready: cronReady,
      lastRun: reminderLast ? { at: reminderLast.createdAt, note: reminderLast.detail } : null,
      action: {
        endpoint: "/api/integrations/checkin-reminder",
        label: "Send reminders now",
        result: "reminders",
      },
    },
    {
      key: "slack",
      name: "Slack daily card",
      trigger: "Every day 17:00 Dubai (cron)",
      detail: status.slack.detail,
      ready: status.slack.configured && cronReady,
      lastRun: slackLast ? { at: slackLast.createdAt, note: slackLast.detail } : null,
      action: {
        endpoint: "/api/integrations/slack/daily",
        label: "Post card now",
        result: "plain",
        text: "Slack daily card posted.",
      },
    },
    {
      key: "buffer",
      name: "Buffer post sync",
      trigger: "Manual — Social media → Sync",
      detail: status.buffer.detail,
      ready: status.buffer.configured,
      action: {
        endpoint: "/api/integrations/buffer/sync",
        label: "Sync Buffer now",
        result: "buffer",
      },
    },
    {
      key: "sendy",
      name: "Sendy emails & campaigns",
      trigger: "On seller outreach · Campaigns screen",
      detail: status.sendy.detail,
      ready: status.sendy.configured,
    },
    {
      key: "kyu",
      name: "KYU vendor webhook",
      trigger: "Vendor callback → /api/integrations/kyu/webhook",
      detail: status.kyu.detail,
      ready: status.kyu.configured,
    },
    {
      key: "payouts",
      name: "Payout batches",
      trigger: "Manual — Payouts screen",
      detail: status.payouts.detail,
      ready: status.payouts.configured,
      lastRun: payoutLast
        ? { at: payoutLast.createdAt, note: `${payoutLast.label} · ${payoutLast.status}` }
        : null,
    },
    {
      key: "zapier",
      name: "Social engager ingest (Zapier / Make)",
      trigger: "POST /api/integrations/buffer/ingest with CRON_SECRET",
      detail: "Adds comments and demo requests into the seller Social queue.",
      ready: cronReady,
    },
    {
      key: "assign",
      name: "Product admin assignments",
      trigger: "Manual — Product admins",
      detail: "Controls which products each admin can see and approve.",
      ready: true,
      lastRun: assignLast ? { at: assignLast.createdAt, note: assignLast.detail } : null,
    },
  ];

  return (
    <AdminShell eyebrow="Super admin · Automations" title="Automations">
      <p className="text-[15px] text-[#5C5557]">
        Everything that runs on a schedule or by webhook. Scheduled jobs need{" "}
        <code className="text-xs">CRON_SECRET</code> set in the environment
        {cronReady ? " (set)." : " (not set yet)."}
      </p>

      <Section title="Automation status">
        <ul className="space-y-3">
          {automations.map((a) => (
            <li
              key={a.key}
              className="rounded-[3px] border border-[#E7E2E3] px-4 py-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    {a.name}{" "}
                    {a.ready ? (
                      <Pill tone="ok">Ready</Pill>
                    ) : (
                      <Pill tone="warn">Needs setup</Pill>
                    )}
                  </p>
                  <p className="mt-1 text-sm text-[#5C5557]">{a.trigger}</p>
                  <p className="mt-1 text-sm text-[#7A7275]">{a.detail}</p>
                  {a.lastRun ? (
                    <p className="mt-1 text-xs text-[#7A7275]">
                      Last run {a.lastRun.at.toLocaleString()}
                      {a.lastRun.note ? ` · ${a.lastRun.note}` : ""}
                    </p>
                  ) : null}
                </div>
                {a.action ? (
                  <RunActionButton
                    endpoint={a.action.endpoint}
                    idleLabel={a.action.label}
                    result={a.action.result}
                    successText={a.action.text}
                    disabled={a.key !== "checkin" && !a.ready}
                    className="lp-btn lp-btn-ghost !min-h-9 !px-3 text-sm"
                  />
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </Section>
    </AdminShell>
  );
}

/**
 * Slack daily update cards via Incoming Webhook or Bot token.
 * Env: SLACK_WEBHOOK_URL and/or SLACK_BOT_TOKEN + SLACK_CHANNEL_ID
 */

export function slackConfigured() {
  return Boolean(
    process.env.SLACK_WEBHOOK_URL?.trim() ||
      (process.env.SLACK_BOT_TOKEN?.trim() && process.env.SLACK_CHANNEL_ID?.trim()),
  );
}

export type DailyCardPayload = {
  dateLabel: string;
  sellersCheckedIn: number;
  sellersTotal: number;
  goals: { name: string; progress: string }[];
  redFlags: { title: string; detail?: string }[];
  topLeads: { company: string; step: string; seller?: string }[];
};

export function buildDailyBlocks(p: DailyCardPayload) {
  const flagText =
    p.redFlags.length === 0
      ? "_No red flags today._"
      : p.redFlags
          .slice(0, 8)
          .map((f) => `• *${f.title}*${f.detail ? ` — ${f.detail}` : ""}`)
          .join("\n");
  const goalText =
    p.goals.length === 0
      ? "_No goals configured._"
      : p.goals.map((g) => `• ${g.name}: *${g.progress}*`).join("\n");
  const leadText =
    p.topLeads.length === 0
      ? "_No active leads flagged._"
      : p.topLeads
          .slice(0, 8)
          .map(
            (l) =>
              `• *${l.company}* · ${l.step}${l.seller ? ` · ${l.seller}` : ""}`,
          )
          .join("\n");

  return [
    {
      type: "header",
      text: { type: "plain_text", text: `customerchi · Daily · ${p.dateLabel}` },
    },
    {
      type: "section",
      fields: [
        {
          type: "mrkdwn",
          text: `*Checked in*\n${p.sellersCheckedIn} / ${p.sellersTotal}`,
        },
        {
          type: "mrkdwn",
          text: `*Red flags*\n${p.redFlags.length}`,
        },
      ],
    },
    { type: "section", text: { type: "mrkdwn", text: `*Goals*\n${goalText}` } },
    { type: "section", text: { type: "mrkdwn", text: `*Needs attention*\n${leadText}` } },
    { type: "section", text: { type: "mrkdwn", text: `*Flags*\n${flagText}` } },
  ];
}

export async function postSlackDaily(
  payload: DailyCardPayload,
): Promise<{ ok: true } | { ok: false; error: string; configured: boolean }> {
  if (!slackConfigured()) {
    return {
      ok: false,
      configured: false,
      error: "Slack not configured (SLACK_WEBHOOK_URL or SLACK_BOT_TOKEN + SLACK_CHANNEL_ID)",
    };
  }

  const blocks = buildDailyBlocks(payload);
  const text = `customerchi daily · ${payload.dateLabel}`;

  try {
    if (process.env.SLACK_WEBHOOK_URL?.trim()) {
      const res = await fetch(process.env.SLACK_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, blocks }),
      });
      const raw = await res.text();
      if (!res.ok || (raw && raw !== "ok")) {
        return { ok: false, configured: true, error: raw || `HTTP ${res.status}` };
      }
      return { ok: true };
    }

    const res = await fetch("https://slack.com/api/chat.postMessage", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.SLACK_BOT_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        channel: process.env.SLACK_CHANNEL_ID,
        text,
        blocks,
      }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!data.ok) {
      return { ok: false, configured: true, error: data.error || "Slack API error" };
    }
    return { ok: true };
  } catch (e) {
    return {
      ok: false,
      configured: true,
      error: e instanceof Error ? e.message : "Slack post failed",
    };
  }
}

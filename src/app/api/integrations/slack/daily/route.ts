import { NextResponse } from "next/server";
import { getSessionUser, isManagerRole } from "@/lib/auth";
import { buildAndPostSlackDaily } from "@/lib/integrations/slack-daily";

function isCronRequest(req: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = req.headers.get("authorization");
  return Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);
}

async function run(req: Request) {
  if (!isCronRequest(req)) {
    const user = await getSessionUser();
    if (!user || !isManagerRole(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const { result, payload } = await buildAndPostSlackDaily();
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error, configured: result.configured, payload },
      { status: result.configured ? 502 : 503 },
    );
  }
  return NextResponse.json({ ok: true, payload });
}

export async function POST(req: Request) {
  return run(req);
}

/** Vercel Cron calls GET with Authorization: Bearer CRON_SECRET. */
export async function GET(req: Request) {
  if (!isCronRequest(req)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return run(req);
}

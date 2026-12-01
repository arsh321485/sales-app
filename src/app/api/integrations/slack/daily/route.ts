import { NextResponse } from "next/server";
import { getSessionUser, isManagerRole } from "@/lib/auth";
import { buildAndPostSlackDaily } from "@/lib/integrations/slack-daily";

export async function POST(req: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");
  const isCron =
    cronSecret && authHeader === `Bearer ${cronSecret}`;

  if (!isCron) {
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

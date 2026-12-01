import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, isMongoObjectId } from "@/lib/auth";
import { logActivity } from "@/lib/leads";
import { createZoomMeeting, zoomConfigured } from "@/lib/integrations/zoom";

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  if (!isMongoObjectId(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const lead = await prisma.lead.findFirst({
    where: { id, isDeleted: false, ownerId: user.id },
    include: { contact: true, organization: true, product: true },
  });
  if (!lead) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const kind = String(body.kind ?? "discovery") === "demo" ? "demo" : "discovery";
  const durationMin = Number(body.durationMin) || (kind === "demo" ? 45 : 30);
  const withName =
    String(body.withName ?? "").trim() || lead.contact?.fullName || "Decision maker";
  const startRaw = String(body.startAt ?? "");
  const startAt = startRaw ? new Date(startRaw) : null;
  if (!startAt || Number.isNaN(startAt.getTime())) {
    return NextResponse.json({ error: "startAt (ISO) required" }, { status: 400 });
  }

  const topic = `${kind === "demo" ? "Demo" : "Discovery"} · ${lead.organization.orgName} · ${lead.product.name}`;
  let joinUrl: string | null = null;
  let zoomMeetingId: string | null = null;
  let zoomError: string | null = null;

  if (zoomConfigured()) {
    try {
      const meeting = await createZoomMeeting({
        topic,
        startTime: startAt,
        durationMin,
        agenda: `With ${withName}. Notes due within 1 hour after the call ends.`,
      });
      joinUrl = meeting.joinUrl;
      zoomMeetingId = meeting.id;
    } catch (e) {
      zoomError = e instanceof Error ? e.message : "Zoom failed";
    }
  } else {
    joinUrl = process.env.NEXT_PUBLIC_TEAMS_MEETING_URL || null;
    zoomError = "Zoom not configured — using Teams booking link fallback if set";
  }

  if (kind === "demo") {
    const demo = await prisma.demo.create({
      data: {
        leadId: lead.id,
        ownerId: user.id,
        scheduledAt: startAt,
        durationMin,
        participants: withName,
        status: "Scheduled",
        teamsMeetingUrl: joinUrl,
        zoomMeetingId,
        nextAction: "Hold demo and send recap",
      },
    });
    await prisma.lead.update({
      where: { id: lead.id },
      data: { cycleStep: "3_demo", nextAction: "Hold demo", nextPhase: "Demo" },
    });
    await logActivity({
      leadId: lead.id,
      userId: user.id,
      activityType: "Demo",
      title: `Demo booked with ${withName}`,
      detail: joinUrl
        ? `Zoom/join: ${joinUrl}${zoomMeetingId ? ` · id ${zoomMeetingId}` : ""}`
        : zoomError || "No join URL",
    });
    return NextResponse.json({
      ok: true,
      kind: "demo",
      id: demo.id,
      joinUrl,
      zoomMeetingId,
      warning: zoomError,
    });
  }

  const meeting = await prisma.meeting.create({
    data: {
      leadId: lead.id,
      ownerId: user.id,
      meetingType: "Discovery",
      scheduledAt: startAt,
      durationMin,
      participants: withName,
      status: "Scheduled",
      teamsMeetingUrl: joinUrl,
      zoomMeetingId,
      nextAction: "Write notes within 1 hour",
    },
  });
  await prisma.lead.update({
    where: { id: lead.id },
    data: {
      cycleStep: "2_discovery",
      nextAction: "Hold discovery call",
      nextPhase: "Meeting",
    },
  });
  await logActivity({
    leadId: lead.id,
    userId: user.id,
    activityType: "Meeting",
    title: `Discovery call booked with ${withName}`,
    detail: joinUrl
      ? `Zoom/join: ${joinUrl}${zoomMeetingId ? ` · id ${zoomMeetingId}` : ""}`
      : zoomError || "No join URL",
  });

  return NextResponse.json({
    ok: true,
    kind: "discovery",
    id: meeting.id,
    joinUrl,
    zoomMeetingId,
    warning: zoomError,
  });
}

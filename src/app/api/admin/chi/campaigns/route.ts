import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, isManagerRole } from "@/lib/auth";
import { canManageProduct, managerProductIds } from "@/lib/admin-scope";
import { sendyCreateCampaign, sendyDefaults } from "@/lib/integrations/sendy";

function clean(v: unknown) {
  const s = typeof v === "string" ? v.trim() : "";
  return s || null;
}

type CampaignRecord = NonNullable<
  Awaited<ReturnType<typeof prisma.campaign.findUnique>>
>;

/** Push a stored campaign to Sendy (draft or send) and persist the outcome. */
async function pushToSendy(c: CampaignRecord, send: boolean) {
  const d = sendyDefaults();
  const fromName = c.fromName || d.fromName;
  const fromEmail = c.fromEmail || d.fromEmail;
  const replyTo = c.replyTo || d.replyTo || fromEmail;
  const listIds = c.sendyListIds || d.listId;
  const brandId = c.sendyBrandId || d.brandId;

  const fail = async (error: string) => {
    const updated = await prisma.campaign.update({
      where: { id: c.id },
      data: { sendStatus: "failed", sendError: error },
    });
    return { ok: false as const, error, campaign: updated };
  };

  if (!c.subject || !c.htmlBody) return fail("Subject and email body are required");
  if (!fromName || !fromEmail) {
    return fail("From name and from email are required (or set SENDY_FROM_NAME / SENDY_FROM_EMAIL)");
  }

  const res = await sendyCreateCampaign({
    title: c.name,
    subject: c.subject,
    fromName,
    fromEmail,
    replyTo: replyTo ?? fromEmail,
    html: c.htmlBody,
    plain: c.plainBody,
    listIds: listIds ?? "",
    brandId,
    send,
  });
  if (!res.ok) return fail(res.error);

  const updated = await prisma.campaign.update({
    where: { id: c.id },
    data: {
      sendStatus: send ? "sending" : "draft",
      sendError: null,
      sentAt: send ? new Date() : c.sentAt,
    },
  });
  return { ok: true as const, message: res.message, campaign: updated };
}

export async function GET() {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const ids = await managerProductIds(user);
  const campaigns = await prisma.campaign.findMany({
    where: { productId: { in: ids } },
    include: { product: true },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ campaigns });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const name = String(body.name ?? "").trim();
  const productId = String(body.productId ?? "");
  if (!name || !productId) {
    return NextResponse.json({ error: "Name and product are required" }, { status: 400 });
  }
  if (!(await canManageProduct(user, productId))) {
    return NextResponse.json({ error: "You cannot manage this product" }, { status: 403 });
  }

  const mode = String(body.mode ?? "track"); // track | draft | send
  const email = mode === "draft" || mode === "send";
  if (email && (!clean(body.subject) || !clean(body.htmlBody))) {
    return NextResponse.json(
      { error: "Subject and email body are required for an email campaign" },
      { status: 400 },
    );
  }

  const campaign = await prisma.campaign.create({
    data: {
      name,
      productId,
      status: String(body.status ?? "Active"),
      goalJson: body.goalJson ? JSON.stringify(body.goalJson) : null,
      startsAt: body.startsAt ? new Date(String(body.startsAt)) : null,
      endsAt: body.endsAt ? new Date(String(body.endsAt)) : null,
      subject: clean(body.subject),
      fromName: clean(body.fromName),
      fromEmail: clean(body.fromEmail),
      replyTo: clean(body.replyTo),
      htmlBody: clean(body.htmlBody),
      plainBody: clean(body.plainBody),
      sendyListIds: clean(body.sendyListIds),
      sendyBrandId: clean(body.sendyBrandId),
      createdById: user.id,
    },
  });

  if (!email) return NextResponse.json({ campaign });

  const result = await pushToSendy(campaign, mode === "send");
  if (!result.ok) {
    return NextResponse.json(
      { error: `Saved, but Sendy failed: ${result.error}`, campaign: result.campaign },
      { status: 502 },
    );
  }
  return NextResponse.json({ campaign: result.campaign, message: result.message });
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const id = String(body.id ?? "");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const existing = await prisma.campaign.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!(await canManageProduct(user, existing.productId))) {
    return NextResponse.json({ error: "You cannot manage this product" }, { status: 403 });
  }

  // Send (or save draft of) an existing campaign through Sendy
  if (body.action === "send" || body.action === "draft") {
    const send = body.action === "send";
    if (send && existing.sendStatus === "sending") {
      return NextResponse.json(
        { error: "This campaign has already been sent" },
        { status: 409 },
      );
    }
    const result = await pushToSendy(existing, send);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 502 });
    }
    return NextResponse.json({ campaign: result.campaign, message: result.message });
  }

  const campaign = await prisma.campaign.update({
    where: { id },
    data: {
      status: body.status ? String(body.status) : undefined,
      name: body.name ? String(body.name) : undefined,
      goalJson:
        body.goalJson !== undefined
          ? JSON.stringify(body.goalJson)
          : undefined,
    },
  });
  return NextResponse.json({ campaign });
}

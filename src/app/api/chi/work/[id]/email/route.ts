import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, isMongoObjectId } from "@/lib/auth";
import { isCorporateEmail } from "@/lib/customerchi";
import { logActivity } from "@/lib/leads";
import { sendySubscribe } from "@/lib/integrations/sendy";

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
    include: { contact: true, product: true, organization: true },
  });
  if (!lead) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const email = String(body.email ?? "").trim().toLowerCase();
  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Email required" }, { status: 400 });
  }
  if (!isCorporateEmail(email)) {
    return NextResponse.json(
      { error: "Corporate emails only — free-mail domains are rejected." },
      { status: 400 },
    );
  }

  const contactName = lead.contact?.fullName ?? "Decision maker";

  if (lead.contactId) {
    await prisma.contact.update({
      where: { id: lead.contactId },
      data: { email, emailOrigin: "seller" },
    });
  } else {
    const contact = await prisma.contact.create({
      data: {
        organizationId: lead.organizationId,
        fullName: contactName,
        email,
        emailOrigin: "seller",
      },
    });
    await prisma.lead.update({
      where: { id },
      data: { contactId: contact.id },
    });
  }

  const listOverride =
    process.env[`SENDY_LIST_${lead.product.code}`] ||
    process.env.SENDY_LIST_ID ||
    null;

  const sendy = await sendySubscribe({
    email,
    name: contactName,
    listId: listOverride,
    customFields: {
      Product: lead.product.slug || lead.product.name,
      Company: lead.organization.orgName,
      LeadCode: lead.leadCode,
    },
  });

  await logActivity({
    leadId: id,
    userId: user.id,
    activityType: "Outreach",
    title: sendy.ok
      ? `Product email ${sendy.status} (${lead.product.name})`
      : `Product email Queued — Sendy error (${lead.product.name})`,
    detail: sendy.ok
      ? `${email} → Sendy list. Brochure, one-pager, intro deck, use cases.`
      : `${email}: ${sendy.error}`,
  });

  if (!sendy.ok && sendy.configured) {
    return NextResponse.json(
      { ok: false, error: sendy.error, status: "Failed" },
      { status: 502 },
    );
  }

  if (!sendy.ok && !sendy.configured) {
    return NextResponse.json({
      ok: true,
      status: "Queued",
      email,
      warning: sendy.error,
    });
  }

  return NextResponse.json({
    ok: true,
    status: sendy.ok ? sendy.status : "Queued",
    email,
  });
}

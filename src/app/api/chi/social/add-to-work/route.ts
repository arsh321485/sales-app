import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, isMongoObjectId } from "@/lib/auth";
import { nextLeadCode, logActivity } from "@/lib/leads";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const engagerId = String(body.engagerId ?? "");
  if (!isMongoObjectId(engagerId)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const engager = await prisma.socialEngager.findUnique({ where: { id: engagerId } });
  if (!engager) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const org = await prisma.organization.create({
    data: {
      orgName: engager.authorName || engager.authorHandle || "Social lead",
      notes: engager.commentText,
      researchStatus: "Needs review",
    },
  });
  const contact = await prisma.contact.create({
    data: {
      organizationId: org.id,
      fullName: engager.authorName || "Social contact",
      linkedinUrl: engager.authorHandle ? `https://linkedin.com/in/${engager.authorHandle}` : null,
    },
  });
  const leadCode = await nextLeadCode(engager.productId);
  const lead = await prisma.lead.create({
    data: {
      leadCode,
      organizationId: org.id,
      productId: engager.productId,
      contactId: contact.id,
      ownerId: user.id,
      source: "Social",
      cycleStep: "1_prospecting",
      workList: "Prospect",
      salesStage: "New",
      nextAction: "LinkedIn connection + corporate email",
    },
  });
  await prisma.socialEngager.update({
    where: { id: engagerId },
    data: {
      status: "added_to_work",
      assignedSellerId: user.id,
      leadId: lead.id,
    },
  });
  await logActivity({
    leadId: lead.id,
    userId: user.id,
    activityType: "Import",
    title: "Added from Social",
    detail: engager.commentText,
  });

  return NextResponse.json({ leadId: lead.id, leadCode: lead.leadCode });
}

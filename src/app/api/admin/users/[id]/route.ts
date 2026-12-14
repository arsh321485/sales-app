import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, isManagerRole, isMongoObjectId, hashPassword } from "@/lib/auth";

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const actor = await getSessionUser();
  if (!actor || !isManagerRole(actor.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await ctx.params;
  if (!isMongoObjectId(id)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }
  if (actor.role !== "SuperAdmin") {
    const target = await prisma.user.findUnique({
      where: { id },
      select: { role: true },
    });
    if (
      !target ||
      ["SuperAdmin", "ProductAdmin", "SalesManager"].includes(target.role)
    ) {
      return NextResponse.json(
        { error: "Only a super admin can change admin accounts" },
        { status: 403 },
      );
    }
  }
  const body = await req.json();
  const data: Record<string, unknown> = {};
  if (body.name != null) data.name = String(body.name).trim();
  if (body.email != null) data.email = String(body.email).trim().toLowerCase();
  if (body.role != null) {
    if (
      actor.role !== "SuperAdmin" &&
      ["SuperAdmin", "ProductAdmin", "SalesManager"].includes(String(body.role))
    ) {
      return NextResponse.json(
        { error: "Only a super admin can grant admin roles" },
        { status: 403 },
      );
    }
    data.role = String(body.role);
  }
  if (body.teamId !== undefined) data.teamId = String(body.teamId || "") || null;
  if (body.isActive != null) {
    if (id === actor.id && !body.isActive) {
      return NextResponse.json({ error: "Cannot deactivate yourself" }, { status: 400 });
    }
    data.isActive = Boolean(body.isActive);
  }
  if (body.password) {
    if (String(body.password).length < 8) {
      return NextResponse.json({ error: "Password min 8 chars" }, { status: 400 });
    }
    data.passwordHash = await hashPassword(String(body.password));
  }
  const updated = await prisma.user.update({
    where: { id },
    data: data as never,
    include: { team: true },
  });
  return NextResponse.json({
    id: updated.id,
    name: updated.name,
    email: updated.email,
    role: updated.role,
    teamId: updated.teamId,
    teamName: updated.team?.name ?? null,
    isActive: updated.isActive,
  });
}

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const actor = await getSessionUser();
  if (!actor || !isManagerRole(actor.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { id } = await ctx.params;
  if (id === actor.id) {
    return NextResponse.json({ error: "Cannot delete yourself" }, { status: 400 });
  }

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }
  if (
    actor.role !== "SuperAdmin" &&
    ["SuperAdmin", "ProductAdmin", "SalesManager"].includes(target.role)
  ) {
    return NextResponse.json(
      { error: "Only a super admin can delete admin accounts" },
      { status: 403 },
    );
  }

  const active = await prisma.lead.count({
    where: { ownerId: id, isDeleted: false, status: "Open" },
  });
  if (active > 0) {
    return NextResponse.json(
      { error: `User owns ${active} open lead(s). Reassign first.` },
      { status: 400 },
    );
  }

  // Clear optional FKs and delete required child rows so inactive users
  // with history (certs, check-ins, day tasks) can be removed.
  await prisma.lead.updateMany({ where: { ownerId: id }, data: { ownerId: null } });
  await prisma.clientRequest.updateMany({
    where: { ownerId: id },
    data: { ownerId: null },
  });
  await prisma.opportunity.updateMany({
    where: { ownerId: id },
    data: { ownerId: null },
  });
  await prisma.activity.updateMany({ where: { userId: id }, data: { userId: null } });
  await prisma.document.updateMany({
    where: { uploadedById: id },
    data: { uploadedById: null },
  });
  await prisma.importLog.updateMany({
    where: { importedById: id },
    data: { importedById: null },
  });
  await prisma.linkedInLead.updateMany({
    where: { assignedToId: id },
    data: { assignedToId: null },
  });
  await prisma.linkedInLead.updateMany({
    where: { researchedById: id },
    data: { researchedById: null },
  });
  await prisma.sellerGoal.updateMany({
    where: { sellerId: id },
    data: { sellerId: null },
  });
  await prisma.sellerDayTask.updateMany({
    where: { createdById: id },
    data: { createdById: actor.id },
  });
  await prisma.notification.deleteMany({ where: { userId: id } });
  await prisma.sellerDayTask.deleteMany({ where: { sellerId: id } });
  await prisma.deliverable.deleteMany({ where: { sellerId: id } });
  await prisma.checkIn.deleteMany({ where: { userId: id } });
  await prisma.sellerCertification.deleteMany({ where: { userId: id } });
  await prisma.productAdminAssignment.deleteMany({ where: { userId: id } });

  try {
    await prisma.user.delete({ where: { id } });
  } catch (e) {
    return NextResponse.json(
      {
        error:
          e instanceof Error
            ? `Could not delete user: ${e.message.slice(0, 180)}`
            : "Could not delete user — related records remain",
      },
      { status: 409 },
    );
  }

  return NextResponse.json({ ok: true });
}

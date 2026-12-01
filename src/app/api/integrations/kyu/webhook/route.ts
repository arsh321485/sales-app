import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { prisma } from "@/lib/db";
import { mapVendorStatus } from "@/lib/integrations/kyu";

function verifyPersona(rawBody: string, signature: string | null) {
  const secret = process.env.PERSONA_WEBHOOK_SECRET;
  if (!secret) return true; // allow if secret not set (dev)
  if (!signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  const raw = await req.text();
  const sig =
    req.headers.get("persona-signature") ||
    req.headers.get("x-persona-signature") ||
    req.headers.get("x-payload-digest");

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Persona-style
  const data = body.data as
    | {
        type?: string;
        id?: string;
        attributes?: { status?: string; referenceId?: string; "reference-id"?: string };
      }
    | undefined;
  const eventName = String(
    (body as { name?: string }).name ||
      (body as { type?: string }).type ||
      "",
  );

  if (eventName.toLowerCase().includes("persona") || data?.type === "inquiry") {
    if (!verifyPersona(raw, sig)) {
      return NextResponse.json({ error: "Bad signature" }, { status: 401 });
    }
    const externalId = data?.id;
    const rawStatus = data?.attributes?.status || "";
    const referenceId =
      data?.attributes?.referenceId ||
      data?.attributes?.["reference-id"] ||
      null;
    const mapped = mapVendorStatus("persona", rawStatus);
    if (externalId && mapped) {
      const user = referenceId
        ? await prisma.user.findUnique({ where: { id: String(referenceId) } })
        : await prisma.user.findFirst({ where: { kyuExternalId: externalId } });
      if (user) {
        await prisma.user.update({
          where: { id: user.id },
          data: {
            kyuStatus: mapped,
            kyuProvider: "persona",
            kyuExternalId: externalId,
            kyuVerifiedAt: mapped === "verified" ? new Date() : null,
          },
        });
        if (mapped === "verified") {
          await prisma.deliverable.updateMany({
            where: { sellerId: user.id, status: "on_hold_kyu" },
            data: { status: "approved" },
          });
        }
        await prisma.auditLog.create({
          data: {
            action: "kyu_webhook",
            entityType: "user",
            entityId: user.id,
            detail: `persona ${rawStatus} → ${mapped}`,
          },
        });
      }
    }
    return NextResponse.json({ ok: true });
  }

  // Sumsub-style
  const applicantId = String(
    (body as { applicantId?: string }).applicantId ||
      (body as { applicant?: { id?: string } }).applicant?.id ||
      "",
  );
  const reviewAnswer = String(
    (body as { reviewResult?: { reviewAnswer?: string } }).reviewResult?.reviewAnswer ||
      (body as { reviewStatus?: string }).reviewStatus ||
      "",
  );
  if (applicantId) {
    const mapped = mapVendorStatus("sumsub", reviewAnswer);
    if (mapped) {
      const user = await prisma.user.findFirst({ where: { kyuExternalId: applicantId } });
      if (user) {
        await prisma.user.update({
          where: { id: user.id },
          data: {
            kyuStatus: mapped,
            kyuProvider: "sumsub",
            kyuVerifiedAt: mapped === "verified" ? new Date() : null,
          },
        });
        if (mapped === "verified") {
          await prisma.deliverable.updateMany({
            where: { sellerId: user.id, status: "on_hold_kyu" },
            data: { status: "approved" },
          });
        }
      }
    }
  }

  return NextResponse.json({ ok: true });
}

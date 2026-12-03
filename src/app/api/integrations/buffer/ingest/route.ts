import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, isManagerRole } from "@/lib/auth";

/**
 * Ingest a social engager (Zapier / Make / Buffer Engage automation).
 * Auth: session manager OR header x-cron-secret / Authorization Bearer CRON_SECRET
 *
 * Body example:
 * {
 *   "productCode": "VF",
 *   "platform": "linkedin",
 *   "authorName": "Sara Chen",
 *   "authorHandle": "sarachen",
 *   "commentText": "Can we book a demo?",
 *   "isDemoRequest": true,
 *   "externalId": "zap_123"
 * }
 */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  const auth = req.headers.get("authorization") || "";
  const cronHeader = req.headers.get("x-cron-secret") || "";
  const bearer = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  const secretOk =
    Boolean(secret) && (cronHeader === secret || bearer === secret);

  if (!secretOk) {
    const user = await getSessionUser();
    if (!user || !isManagerRole(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const body = await req.json().catch(() => ({}));
  const productCode = String(body.productCode || body.product || "")
    .trim()
    .toUpperCase();
  const platform = String(body.platform || "linkedin").trim().toLowerCase();
  const authorName = String(body.authorName || body.name || "").trim() || null;
  const authorHandle =
    String(body.authorHandle || body.handle || "").trim().replace(/^@/, "") ||
    null;
  const commentText = String(
    body.commentText || body.text || body.message || "",
  ).trim();
  const isDemoRequest = Boolean(
    body.isDemoRequest ??
      /demo|walkthrough|book a call|schedule/i.test(commentText),
  );
  const externalId = body.externalId
    ? String(body.externalId)
    : body.id
      ? `ingest_${body.id}`
      : null;

  if (!commentText && !authorName && !authorHandle) {
    return NextResponse.json(
      { error: "Need authorName/authorHandle or commentText" },
      { status: 400 },
    );
  }

  let product = productCode
    ? await prisma.product.findFirst({
        where: { code: productCode, isActive: true },
      })
    : null;
  if (!product) {
    product = await prisma.product.findFirst({ where: { isActive: true } });
  }
  if (!product) {
    return NextResponse.json({ error: "No product found" }, { status: 400 });
  }

  if (externalId) {
    const dup = await prisma.socialEngager.findFirst({ where: { externalId } });
    if (dup) {
      return NextResponse.json({ ok: true, id: dup.id, deduped: true });
    }
  }

  const row = await prisma.socialEngager.create({
    data: {
      productId: product.id,
      platform,
      authorName,
      authorHandle,
      commentText: commentText || "Social engagement",
      isDemoRequest,
      status: "new",
      externalId,
      source: String(body.source || "zapier"),
      postedAt: body.postedAt ? new Date(String(body.postedAt)) : new Date(),
    },
  });

  return NextResponse.json({
    ok: true,
    id: row.id,
    productCode: product.code,
  });
}

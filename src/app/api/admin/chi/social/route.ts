import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, isManagerRole } from "@/lib/auth";
import { managerProductIds } from "@/lib/admin-scope";

/** Admin creates a SocialEngager manually. */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const productId = String(body.productId || "");
  const scope = await managerProductIds(user);
  if (!productId || (scope.length && !scope.includes(productId))) {
    return NextResponse.json({ error: "Invalid product" }, { status: 400 });
  }

  const authorName = String(body.authorName || "").trim() || null;
  const authorHandle =
    String(body.authorHandle || "").trim().replace(/^@/, "") || null;
  const commentText = String(body.commentText || "").trim();
  if (!commentText) {
    return NextResponse.json({ error: "commentText required" }, { status: 400 });
  }

  const row = await prisma.socialEngager.create({
    data: {
      productId,
      platform: String(body.platform || "linkedin").toLowerCase(),
      authorName,
      authorHandle,
      commentText,
      isDemoRequest: Boolean(body.isDemoRequest),
      status: "new",
      source: "manual",
      postedAt: new Date(),
    },
  });

  return NextResponse.json(row);
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json();
  const id = String(body.id || "");
  const status = String(body.status || "");
  if (!id || !["new", "assigned", "dismissed", "added_to_work"].includes(status)) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const row = await prisma.socialEngager.update({
    where: { id },
    data: { status },
  });
  return NextResponse.json(row);
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, isManagerRole } from "@/lib/auth";
import {
  bufferAccountOrgs,
  bufferChannels,
  bufferConfigured,
  bufferOrganizationId,
  bufferSentPosts,
  mapBufferServiceToPlatform,
  productCodeForBufferChannel,
} from "@/lib/integrations/buffer";

/**
 * Pull Buffer org/channels/sent posts.
 * High-engagement posts can optionally seed a SocialEngager stub
 * (Buffer API has no per-commenter identities).
 */
export async function POST() {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!bufferConfigured()) {
    return NextResponse.json(
      { error: "Set BUFFER_API_KEY in env" },
      { status: 400 },
    );
  }

  let orgId = bufferOrganizationId();
  if (!orgId) {
    const orgs = await bufferAccountOrgs();
    if (!orgs.ok) {
      return NextResponse.json({ error: orgs.error }, { status: 502 });
    }
    orgId = orgs.data.account.organizations[0]?.id ?? null;
  }
  if (!orgId) {
    return NextResponse.json(
      { error: "No Buffer organization — set BUFFER_ORGANIZATION_ID" },
      { status: 400 },
    );
  }

  const [channelsRes, postsRes] = await Promise.all([
    bufferChannels(orgId),
    bufferSentPosts(orgId, 25),
  ]);

  if (!channelsRes.ok) {
    return NextResponse.json({ error: channelsRes.error }, { status: 502 });
  }
  if (!postsRes.ok) {
    return NextResponse.json({ error: postsRes.error }, { status: 502 });
  }

  const channelMap = new Map(
    channelsRes.data.channels.edges.map((e) => [
      e.node.id,
      {
        service: e.node.service || e.node.type || "buffer",
        name: e.node.name || e.node.id,
      },
    ]),
  );

  const products = await prisma.product.findMany({
    where: { isActive: true },
    select: { id: true, code: true, slug: true, name: true },
  });
  const byCode = new Map(products.map((p) => [p.code.toUpperCase(), p]));

  let seeded = 0;
  const posts = [];

  for (const edge of postsRes.data.posts.edges) {
    const node = edge.node;
    const ch = channelMap.get(node.channelId || "");
    const platform = mapBufferServiceToPlatform(ch?.service);
    const comments = node.metrics?.comments ?? 0;
    const reactions = node.metrics?.reactions ?? 0;

    posts.push({
      id: node.id,
      text: node.text,
      sentAt: node.sentAt,
      channel: ch?.name ?? node.channelId,
      platform,
      comments,
      reactions,
      link: node.externalLink,
    });

    // Seed a review stub when a post has comments (seller qualifies who)
    if (comments > 0) {
      const code =
        productCodeForBufferChannel(node.channelId || "") ||
        process.env.BUFFER_DEFAULT_PRODUCT_CODE?.trim() ||
        products[0]?.code;
      const product = code ? byCode.get(code.toUpperCase()) : products[0];
      if (!product) continue;

      const externalId = `buffer_post_${node.id}`;
      const existing = await prisma.socialEngager.findFirst({
        where: { externalId },
      });
      if (existing) continue;

      await prisma.socialEngager.create({
        data: {
          productId: product.id,
          platform,
          authorName: ch?.name || "Buffer post",
          authorHandle: null,
          commentText: [
            `Buffer post has ${comments} comment(s), ${reactions} reaction(s).`,
            node.text ? `Post: ${node.text.slice(0, 280)}` : null,
            "Open Buffer Engage to identify commenters, then Add engager or use Zapier.",
          ]
            .filter(Boolean)
            .join("\n"),
          isDemoRequest: false,
          status: "new",
          externalId,
          source: "buffer",
          postedAt: node.sentAt ? new Date(node.sentAt) : new Date(),
        },
      });
      seeded++;
    }
  }

  return NextResponse.json({
    ok: true,
    organizationId: orgId,
    channels: channelsRes.data.channels.edges.length,
    posts: posts.length,
    engagersSeeded: seeded,
    postsPreview: posts.slice(0, 10),
  });
}

export async function GET() {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return NextResponse.json({
    configured: bufferConfigured(),
    organizationId: bufferOrganizationId(),
  });
}

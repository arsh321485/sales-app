import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, isManagerRole } from "@/lib/auth";
import {
  bufferAccountOrgs,
  bufferApiKeys,
  bufferChannels,
  bufferConfigured,
  bufferOrganizationId,
  bufferSentPosts,
  mapBufferServiceToPlatform,
  productCodeForBufferChannel,
} from "@/lib/integrations/buffer";

/**
 * Pull Buffer channels/posts from every configured API key
 * (supports multiple free Buffer accounts).
 */
export async function POST() {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const keys = bufferApiKeys();
  if (!keys.length) {
    return NextResponse.json(
      { error: "Set BUFFER_API_KEY (and BUFFER_API_KEY_2 for a second account)" },
      { status: 400 },
    );
  }

  const products = await prisma.product.findMany({
    where: { isActive: true },
    select: { id: true, code: true, slug: true, name: true },
  });
  const byCode = new Map(products.map((p) => [p.code.toUpperCase(), p]));

  let totalChannels = 0;
  let totalPosts = 0;
  let seeded = 0;
  const postsPreview: Array<Record<string, unknown>> = [];
  const accountResults: Array<Record<string, unknown>> = [];
  const errors: string[] = [];

  for (let i = 0; i < keys.length; i++) {
    const apiKey = keys[i];
    const label = i === 0 ? "account-1" : `account-${i + 1}`;

    let orgId = i === 0 ? bufferOrganizationId() : null;
    if (!orgId) {
      const orgs = await bufferAccountOrgs(apiKey);
      if (!orgs.ok) {
        errors.push(`${label}: ${orgs.error}`);
        continue;
      }
      orgId = orgs.data.account.organizations[0]?.id ?? null;
    }
    if (!orgId) {
      errors.push(`${label}: no organization`);
      continue;
    }

    const [channelsRes, postsRes] = await Promise.all([
      bufferChannels(apiKey, orgId),
      bufferSentPosts(apiKey, orgId, 25),
    ]);

    if (!channelsRes.ok) {
      errors.push(`${label} channels: ${channelsRes.error}`);
      continue;
    }
    if (!postsRes.ok) {
      errors.push(`${label} posts: ${postsRes.error}`);
      continue;
    }

    const channelCount = channelsRes.data.channels.edges.length;
    const postCount = postsRes.data.posts.edges.length;
    totalChannels += channelCount;
    totalPosts += postCount;

    const channelMap = new Map(
      channelsRes.data.channels.edges.map((e) => [
        e.node.id,
        {
          service: e.node.service || e.node.type || "buffer",
          name: e.node.name || e.node.id,
        },
      ]),
    );

    let accountSeeded = 0;
    for (const edge of postsRes.data.posts.edges) {
      const node = edge.node;
      const ch = channelMap.get(node.channelId || "");
      const platform = mapBufferServiceToPlatform(ch?.service);
      const comments = node.metrics?.comments ?? 0;
      const reactions = node.metrics?.reactions ?? 0;
      const impressions = node.metrics?.impressions ?? 0;
      const reach = node.metrics?.reach ?? 0;
      const clicks = node.metrics?.clicks ?? 0;

      if (postsPreview.length < 15) {
        postsPreview.push({
          account: label,
          id: node.id,
          text: node.text,
          sentAt: node.sentAt,
          channel: ch?.name ?? node.channelId,
          platform,
          comments,
          reactions,
          impressions,
          reach,
          clicks,
          link: node.externalLink,
        });
      }

      if (comments > 0 || reactions > 5) {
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
              `Buffer (${platform}) · ${comments} comments · ${reactions} reactions` +
                (impressions ? ` · ${impressions} impressions` : "") +
                (reach ? ` · ${reach} reach` : "") +
                (clicks ? ` · ${clicks} clicks` : "") +
                ".",
              node.text ? `Post: ${node.text.slice(0, 280)}` : null,
              "Open Buffer to see who engaged, then Add engager with their name.",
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
        accountSeeded++;
        seeded++;
      }
    }

    accountResults.push({
      account: label,
      organizationId: orgId,
      channels: channelCount,
      posts: postCount,
      engagersSeeded: accountSeeded,
      channelsList: channelsRes.data.channels.edges.map((e) => ({
        id: e.node.id,
        name: e.node.name,
        service: e.node.service || e.node.type,
      })),
    });
  }

  if (!accountResults.length) {
    return NextResponse.json(
      { error: errors.join(" · ") || "No Buffer accounts synced" },
      { status: 502 },
    );
  }

  return NextResponse.json({
    ok: true,
    accounts: accountResults.length,
    channels: totalChannels,
    posts: totalPosts,
    engagersSeeded: seeded,
    accountResults,
    postsPreview,
    errors: errors.length ? errors : undefined,
  });
}

export async function GET() {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return NextResponse.json({
    configured: bufferConfigured(),
    keys: bufferApiKeys().length,
    organizationId: bufferOrganizationId(),
  });
}

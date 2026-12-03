import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, isManagerRole } from "@/lib/auth";
import {
  bufferAccountOrgs,
  bufferChannels,
  bufferConfigured,
  bufferKeyEntries,
  bufferOrganizationId,
  bufferSentPosts,
  mapBufferServiceToPlatform,
  productCodeForBufferChannel,
} from "@/lib/integrations/buffer";

/**
 * Sync every configured Buffer account (e.g. 6 free logins = 6 keys).
 * Product mapping: key-scoped code (BUFFER_API_KEY_VF) or BUFFER_CHANNEL_<id>.
 */
export async function POST() {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const entries = bufferKeyEntries();
  if (!entries.length) {
    return NextResponse.json(
      {
        error:
          "Set Buffer keys, e.g. BUFFER_API_KEY_VF + BUFFER_API_KEY_VF_2 (one key per free Buffer login)",
      },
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

  for (let i = 0; i < entries.length; i++) {
    const { apiKey, productCode: keyProduct, label } = entries[i];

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

      const resolvedCode =
        productCodeForBufferChannel(node.channelId || "", keyProduct) ||
        products[0]?.code;

      if (postsPreview.length < 20) {
        postsPreview.push({
          account: label,
          productCode: resolvedCode,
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
        const product = resolvedCode
          ? byCode.get(resolvedCode.toUpperCase())
          : products[0];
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
              `Buffer (${platform} · ${product.code}) · ${comments} comments · ${reactions} reactions` +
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
      productCode: keyProduct,
      organizationId: orgId,
      channels: channelCount,
      posts: postCount,
      engagersSeeded: accountSeeded,
      channelsList: channelsRes.data.channels.edges.map((e) => ({
        id: e.node.id,
        name: e.node.name,
        service: e.node.service || e.node.type,
        mapWith: `BUFFER_CHANNEL_${e.node.id}=${keyProduct || "VF"}`,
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
  const entries = bufferKeyEntries();
  return NextResponse.json({
    configured: bufferConfigured(),
    keys: entries.length,
    accounts: entries.map((e) => ({
      label: e.label,
      productCode: e.productCode,
    })),
  });
}

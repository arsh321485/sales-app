import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, isManagerRole } from "@/lib/auth";
import {
  bufferAccountOrgs,
  bufferAllSentPosts,
  bufferChannels,
  bufferConfigured,
  bufferKeyEntries,
  bufferMetricValue,
  bufferOrganizationId,
  mapBufferServiceToPlatform,
  productCodeForBufferChannel,
  type BufferPostMetric,
} from "@/lib/integrations/buffer";

/**
 * Sync every configured Buffer account into BufferPost rows (full metrics).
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
  let upserted = 0;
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
      bufferAllSentPosts(apiKey, orgId, 50, 4),
    ]);

    if (!channelsRes.ok) {
      errors.push(`${label} channels: ${channelsRes.error}`);
      continue;
    }
    if (!postsRes.ok) {
      errors.push(`${label} posts: ${postsRes.error}`);
      continue;
    }

    const channels = channelsRes.data.channels;
    const channelCount = channels.length;
    const postCount = postsRes.nodes.length;
    totalChannels += channelCount;
    totalPosts += postCount;

    const channelMap = new Map(
      channels.map((ch) => [
        ch.id,
        {
          service: ch.service || "buffer",
          name: ch.displayName || ch.name || ch.id,
        },
      ]),
    );

    let accountUpserted = 0;
    for (const node of postsRes.nodes) {
      const ch = channelMap.get(node.channelId || "");
      const platform = mapBufferServiceToPlatform(ch?.service);
      const metrics = node.metrics as BufferPostMetric[] | null | undefined;
      const comments = bufferMetricValue(metrics, "comments");
      const reactions = bufferMetricValue(metrics, "reactions");
      const impressions = bufferMetricValue(metrics, "impressions");
      const reach = bufferMetricValue(metrics, "reach");
      const clicks = bufferMetricValue(metrics, "clicks");
      const shares = bufferMetricValue(metrics, "shares");
      const reposts = bufferMetricValue(metrics, "reposts");

      const resolvedCode =
        productCodeForBufferChannel(node.channelId || "", keyProduct) ||
        products[0]?.code ||
        null;
      const product = resolvedCode
        ? byCode.get(resolvedCode.toUpperCase())
        : products[0];

      const sentAt = node.sentAt
        ? new Date(node.sentAt)
        : node.dueAt
          ? new Date(node.dueAt)
          : null;

      await prisma.bufferPost.upsert({
        where: { bufferPostId: node.id },
        create: {
          bufferPostId: node.id,
          productId: product?.id ?? null,
          productCode: resolvedCode,
          accountLabel: label,
          channelId: node.channelId || null,
          channelName: ch?.name ?? null,
          platform,
          text: node.text || null,
          externalLink: node.externalLink || null,
          sentAt,
          comments,
          reactions,
          impressions,
          reach,
          clicks,
          shares,
          reposts,
          metricsJson: metrics?.length ? JSON.stringify(metrics) : null,
          syncedAt: new Date(),
        },
        update: {
          productId: product?.id ?? null,
          productCode: resolvedCode,
          accountLabel: label,
          channelId: node.channelId || null,
          channelName: ch?.name ?? null,
          platform,
          text: node.text || null,
          externalLink: node.externalLink || null,
          sentAt,
          comments,
          reactions,
          impressions,
          reach,
          clicks,
          shares,
          reposts,
          metricsJson: metrics?.length ? JSON.stringify(metrics) : null,
          syncedAt: new Date(),
        },
      });
      accountUpserted++;
      upserted++;
    }

    accountResults.push({
      account: label,
      productCode: keyProduct,
      organizationId: orgId,
      channels: channelCount,
      posts: postCount,
      upserted: accountUpserted,
      channelsList: channels.map((ch) => ({
        id: ch.id,
        name: ch.displayName || ch.name,
        service: ch.service,
        mapWith: `BUFFER_CHANNEL_${ch.id}=${keyProduct || "VF"}`,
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
    upserted,
    accountResults,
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

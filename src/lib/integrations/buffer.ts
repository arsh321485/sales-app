/**
 * Buffer GraphQL API — multi-account (free plan: 3 channels per Buffer login).
 *
 * Env patterns (any can be combined):
 *   BUFFER_API_KEY=...
 *   BUFFER_API_KEY_2=...
 *   BUFFER_API_KEY_VF=...          # key tied to product code VF
 *   BUFFER_API_KEY_VF_2=...
 *   BUFFER_API_KEYS=VF:key1,VF:key2,GM:key3,GM:key4
 *
 * Channel override: BUFFER_CHANNEL_<channelId>=VF
 */

const BUFFER_URL = "https://api.buffer.com";

export type BufferKeyEntry = {
  apiKey: string;
  /** Product code hint (VF, GM, …) when key is product-scoped */
  productCode: string | null;
  label: string;
};

/** All Buffer keys with optional product binding. */
export function bufferKeyEntries(): BufferKeyEntry[] {
  const out: BufferKeyEntry[] = [];
  const seen = new Set<string>();

  function add(apiKey: string, productCode: string | null, label: string) {
    const key = apiKey.trim();
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push({
      apiKey: key,
      productCode: productCode ? productCode.toUpperCase() : null,
      label,
    });
  }

  // BUFFER_API_KEYS=VF:key1,VF:key2,GM:key3
  const packed = process.env.BUFFER_API_KEYS?.trim();
  if (packed) {
    packed.split(",").forEach((part, i) => {
      const raw = part.trim();
      if (!raw) return;
      const colon = raw.indexOf(":");
      if (colon > 0 && colon < 8) {
        const code = raw.slice(0, colon).trim();
        const key = raw.slice(colon + 1).trim();
        if (/^[A-Za-z0-9]{1,8}$/.test(code) && key) {
          add(key, code, `${code}-${i + 1}`);
          return;
        }
      }
      add(raw, null, `key-${i + 1}`);
    });
  }

  // BUFFER_API_KEY + BUFFER_API_KEY_2 …
  const primary = process.env.BUFFER_API_KEY?.trim();
  if (primary) add(primary, process.env.BUFFER_DEFAULT_PRODUCT_CODE?.trim() || null, "account-1");
  for (let i = 2; i <= 12; i++) {
    const k = process.env[`BUFFER_API_KEY_${i}`]?.trim();
    if (k) add(k, null, `account-${i}`);
  }

  // BUFFER_API_KEY_VF, BUFFER_API_KEY_VF_2, BUFFER_API_KEY_GM, …
  for (const [envKey, value] of Object.entries(process.env)) {
    const m = /^BUFFER_API_KEY_([A-Z0-9]+)(?:_(\d+))?$/i.exec(envKey);
    if (!m || !value?.trim()) continue;
    const code = m[1].toUpperCase();
    // skip numeric-only suffixes already handled as BUFFER_API_KEY_2
    if (/^\d+$/.test(code)) continue;
    const n = m[2] || "1";
    add(value.trim(), code, `${code}-${n}`);
  }

  return out;
}

export function bufferApiKeys(): string[] {
  return bufferKeyEntries().map((e) => e.apiKey);
}

export function bufferConfigured() {
  return bufferKeyEntries().length > 0;
}

export function bufferOrganizationId() {
  return process.env.BUFFER_ORGANIZATION_ID?.trim() || null;
}

type GqlResult<T> = {
  data?: T;
  errors?: Array<{ message: string }>;
};

async function bufferGql<T>(
  apiKey: string,
  query: string,
  variables?: Record<string, unknown>,
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  if (!apiKey) return { ok: false, error: "Buffer API key missing" };

  const res = await fetch(BUFFER_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ query, variables }),
  });

  const json = (await res.json().catch(() => ({}))) as GqlResult<T>;
  if (!res.ok) {
    return {
      ok: false,
      error: json.errors?.[0]?.message || `Buffer HTTP ${res.status}`,
    };
  }
  if (json.errors?.length) {
    return { ok: false, error: json.errors.map((e) => e.message).join("; ") };
  }
  if (!json.data) return { ok: false, error: "Empty Buffer response" };
  return { ok: true, data: json.data };
}

export async function bufferAccountOrgs(apiKey: string) {
  return bufferGql<{
    account: { organizations: Array<{ id: string; name?: string }> };
  }>(
    apiKey,
    `
    query {
      account {
        organizations {
          id
          name
        }
      }
    }
  `,
  );
}

export type BufferChannel = {
  id: string;
  name?: string | null;
  displayName?: string | null;
  service?: string | null;
};

export type BufferPostMetric = {
  type: string;
  value: number;
};

export type BufferPost = {
  id: string;
  text?: string | null;
  status?: string | null;
  sentAt?: string | null;
  dueAt?: string | null;
  channelId?: string | null;
  externalLink?: string | null;
  metrics?: BufferPostMetric[] | null;
};

/** Buffer returns channels as a plain list (not Relay edges). */
export async function bufferChannels(apiKey: string, organizationId: string) {
  return bufferGql<{ channels: BufferChannel[] }>(
    apiKey,
    `
    query Channels($orgId: OrganizationId!) {
      channels(input: { organizationId: $orgId }) {
        id
        name
        displayName
        service
      }
    }
  `,
    { orgId: organizationId },
  );
}

export async function bufferSentPosts(
  apiKey: string,
  organizationId: string,
  first = 20,
  after?: string | null,
) {
  return bufferGql<{
    posts: {
      edges: Array<{ node: BufferPost; cursor?: string }>;
      pageInfo: {
        hasNextPage: boolean;
        endCursor?: string | null;
      };
    };
  }>(
    apiKey,
    `
    query SentPosts($orgId: OrganizationId!, $first: Int!, $after: String) {
      posts(
        first: $first
        after: $after
        input: {
          organizationId: $orgId
          filter: { status: [sent] }
          sort: [{ field: dueAt, direction: desc }]
        }
      ) {
        edges {
          cursor
          node {
            id
            text
            status
            sentAt
            dueAt
            channelId
            externalLink
            metrics {
              type
              value
            }
          }
        }
        pageInfo {
          hasNextPage
          endCursor
        }
      }
    }
  `,
    { orgId: organizationId, first, after: after || null },
  );
}

/** Page through sent posts (Buffer free orgs are small; cap pages for safety). */
export async function bufferAllSentPosts(
  apiKey: string,
  organizationId: string,
  pageSize = 50,
  maxPages = 4,
) {
  const nodes: BufferPost[] = [];
  let after: string | null | undefined = null;
  for (let page = 0; page < maxPages; page++) {
    const res = await bufferSentPosts(apiKey, organizationId, pageSize, after);
    if (!res.ok) {
      return { ok: false as const, error: res.error, nodes };
    }
    for (const edge of res.data.posts.edges) nodes.push(edge.node);
    if (!res.data.posts.pageInfo.hasNextPage) {
      return { ok: true as const, nodes };
    }
    after = res.data.posts.pageInfo.endCursor;
    if (!after) break;
  }
  return { ok: true as const, nodes };
}

/** Pull a named metric from Buffer's metrics array. */
export function bufferMetricValue(
  metrics: BufferPostMetric[] | null | undefined,
  type: string,
): number {
  if (!metrics?.length) return 0;
  const hit = metrics.find((m) => m.type === type);
  return hit?.value ?? 0;
}

export function mapBufferServiceToPlatform(service?: string | null): string {
  const s = (service || "").toLowerCase();
  if (s.includes("linkedin")) return "linkedin";
  if (s.includes("twitter") || s === "x" || s.includes("x_")) return "x";
  if (s.includes("instagram")) return "instagram";
  if (s.includes("facebook")) return "facebook";
  if (s.includes("pinterest")) return "pinterest";
  if (s.includes("threads")) return "threads";
  return service?.toLowerCase() || "buffer";
}

export function productCodeForBufferChannel(
  channelId: string,
  keyProductCode?: string | null,
): string | null {
  const specific = process.env[`BUFFER_CHANNEL_${channelId}`]?.trim();
  if (specific) return specific.toUpperCase();
  if (keyProductCode) return keyProductCode.toUpperCase();
  return process.env.BUFFER_DEFAULT_PRODUCT_CODE?.trim()?.toUpperCase() || null;
}

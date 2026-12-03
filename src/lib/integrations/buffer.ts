/**
 * Buffer GraphQL API — posts, channels, orgs.
 * Supports multiple free Buffer accounts via BUFFER_API_KEY + BUFFER_API_KEY_2…
 * Note: Buffer does not expose individual commenter identities via API.
 * Docs: https://developers.buffer.com/
 */

const BUFFER_URL = "https://api.buffer.com";

/** All configured Buffer API keys (primary + _2, _3… or comma-separated). */
export function bufferApiKeys(): string[] {
  const fromList = (process.env.BUFFER_API_KEYS || "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
  if (fromList.length) return [...new Set(fromList)];

  const keys: string[] = [];
  const primary = process.env.BUFFER_API_KEY?.trim();
  if (primary) keys.push(primary);
  for (let i = 2; i <= 8; i++) {
    const k = process.env[`BUFFER_API_KEY_${i}`]?.trim();
    if (k) keys.push(k);
  }
  return [...new Set(keys)];
}

export function bufferConfigured() {
  return bufferApiKeys().length > 0;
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

export async function bufferChannels(apiKey: string, organizationId: string) {
  return bufferGql<{
    channels: {
      edges: Array<{
        node: {
          id: string;
          name?: string | null;
          service?: string | null;
          type?: string | null;
        };
      }>;
    };
  }>(
    apiKey,
    `
    query Channels($orgId: ID!) {
      channels(first: 50, input: { organizationId: $orgId }) {
        edges {
          node {
            id
            name
            service
            type
          }
        }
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
) {
  return bufferGql<{
    posts: {
      edges: Array<{
        node: {
          id: string;
          text?: string | null;
          status?: string | null;
          sentAt?: string | null;
          channelId?: string | null;
          externalLink?: string | null;
          metrics?: {
            comments?: number | null;
            reactions?: number | null;
            impressions?: number | null;
            reach?: number | null;
            clicks?: number | null;
          } | null;
        };
      }>;
    };
  }>(
    apiKey,
    `
    query SentPosts($orgId: ID!, $first: Int!) {
      posts(
        first: $first
        input: {
          organizationId: $orgId
          filter: { status: [sent] }
          sort: [{ field: sentAt, direction: desc }]
        }
      ) {
        edges {
          node {
            id
            text
            status
            sentAt
            channelId
            externalLink
            metrics {
              comments
              reactions
              impressions
              reach
              clicks
            }
          }
        }
      }
    }
  `,
    { orgId: organizationId, first },
  );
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

export function productCodeForBufferChannel(channelId: string): string | null {
  const specific = process.env[`BUFFER_CHANNEL_${channelId}`]?.trim();
  if (specific) return specific;
  return process.env.BUFFER_DEFAULT_PRODUCT_CODE?.trim() || null;
}

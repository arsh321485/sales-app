/**
 * Buffer GraphQL API — posts, channels, orgs.
 * Note: Buffer does not expose individual commenter identities via API.
 * Engagers enter Social via Zapier webhook or admin manual add.
 * Docs: https://developers.buffer.com/
 */

const BUFFER_URL = "https://api.buffer.com";

export function bufferConfigured() {
  return Boolean(process.env.BUFFER_API_KEY?.trim());
}

export function bufferOrganizationId() {
  return process.env.BUFFER_ORGANIZATION_ID?.trim() || null;
}

type GqlResult<T> = {
  data?: T;
  errors?: Array<{ message: string }>;
};

async function bufferGql<T>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  const key = process.env.BUFFER_API_KEY?.trim();
  if (!key) return { ok: false, error: "BUFFER_API_KEY not set" };

  const res = await fetch(BUFFER_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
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

export type BufferOrg = { id: string; name?: string | null };
export type BufferChannel = {
  id: string;
  name?: string | null;
  service?: string | null;
  displayName?: string | null;
};
export type BufferPost = {
  id: string;
  text?: string | null;
  status?: string | null;
  sentAt?: string | null;
  channelId?: string | null;
  externalLink?: string | null;
  metrics?: { comments?: number | null; reactions?: number | null } | null;
};

export async function bufferAccountOrgs() {
  return bufferGql<{
    account: { organizations: Array<{ id: string; name?: string }> };
  }>(`
    query {
      account {
        organizations {
          id
          name
        }
      }
    }
  `);
}

export async function bufferChannels(organizationId: string) {
  // Channel field names vary slightly across Buffer schema versions —
  // request a minimal safe set.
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

export async function bufferSentPosts(organizationId: string, first = 20) {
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
          } | null;
        };
      }>;
    };
  }>(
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
  if (s.includes("threads")) return "threads";
  return service?.toLowerCase() || "buffer";
}

/** Resolve which product a Buffer channel maps to (env override or default). */
export function productCodeForBufferChannel(channelId: string): string | null {
  const specific = process.env[`BUFFER_CHANNEL_${channelId}`]?.trim();
  if (specific) return specific;
  return process.env.BUFFER_DEFAULT_PRODUCT_CODE?.trim() || null;
}

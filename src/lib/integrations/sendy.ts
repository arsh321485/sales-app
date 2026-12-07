/**
 * Sendy subscribe + optional transactional list push.
 * Docs: POST {SENDY_URL}/subscribe with api_key, list, email, name, boolean=true
 */

export type SendyResult =
  | { ok: true; status: "Sent" | "Already subscribed"; raw: string }
  | { ok: false; error: string; configured: boolean };

export function sendyConfigured() {
  return Boolean(
    process.env.SENDY_URL?.trim() &&
      process.env.SENDY_API_KEY?.trim() &&
      process.env.SENDY_LIST_ID?.trim(),
  );
}

export async function sendySubscribe(opts: {
  email: string;
  name?: string | null;
  listId?: string | null;
  customFields?: Record<string, string>;
}): Promise<SendyResult> {
  const base = process.env.SENDY_URL?.replace(/\/$/, "");
  const apiKey = process.env.SENDY_API_KEY;
  const list = opts.listId || process.env.SENDY_LIST_ID;

  if (!base || !apiKey || !list) {
    return {
      ok: false,
      configured: false,
      error: "Sendy not configured (SENDY_URL, SENDY_API_KEY, SENDY_LIST_ID)",
    };
  }

  const body = new URLSearchParams();
  body.set("api_key", apiKey);
  body.set("email", opts.email);
  body.set("list", list);
  body.set("boolean", "true");
  if (opts.name) body.set("name", opts.name);
  if (opts.customFields) {
    for (const [k, v] of Object.entries(opts.customFields)) {
      body.set(k, v);
    }
  }

  try {
    const res = await fetch(`${base}/subscribe`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    const raw = (await res.text()).trim();
    if (raw === "1" || raw.toLowerCase() === "true") {
      return { ok: true, status: "Sent", raw };
    }
    if (/already subscribed/i.test(raw)) {
      return { ok: true, status: "Already subscribed", raw };
    }
    return { ok: false, configured: true, error: raw || `HTTP ${res.status}` };
  } catch (e) {
    return {
      ok: false,
      configured: true,
      error: e instanceof Error ? e.message : "Sendy request failed",
    };
  }
}

/* ------------------------- Campaigns ------------------------- */

export function sendyCampaignsConfigured() {
  return Boolean(
    process.env.SENDY_URL?.trim() && process.env.SENDY_API_KEY?.trim(),
  );
}

export function sendyDefaults() {
  return {
    listId: process.env.SENDY_LIST_ID?.trim() ?? "",
    brandId: process.env.SENDY_BRAND_ID?.trim() ?? "",
    fromName: process.env.SENDY_FROM_NAME?.trim() ?? "",
    fromEmail: process.env.SENDY_FROM_EMAIL?.trim() ?? "",
    replyTo: process.env.SENDY_REPLY_TO?.trim() ?? "",
  };
}

export type SendyCampaignResult =
  | { ok: true; message: string; sent: boolean }
  | { ok: false; error: string };

/**
 * Create a Sendy campaign. With `send: true` it is sent immediately to the
 * given lists; otherwise a draft is created inside Sendy (needs a brand id).
 * Docs: POST {SENDY_URL}/api/campaigns/create.php
 */
export async function sendyCreateCampaign(opts: {
  title: string;
  subject: string;
  fromName: string;
  fromEmail: string;
  replyTo: string;
  html: string;
  plain?: string | null;
  listIds: string;
  brandId?: string | null;
  send: boolean;
}): Promise<SendyCampaignResult> {
  const base = process.env.SENDY_URL?.replace(/\/$/, "");
  const apiKey = process.env.SENDY_API_KEY;
  if (!base || !apiKey) {
    return {
      ok: false,
      error: "Sendy not configured (SENDY_URL, SENDY_API_KEY)",
    };
  }
  if (!opts.listIds.trim()) {
    return { ok: false, error: "Choose at least one Sendy list ID" };
  }
  if (!opts.send && !opts.brandId?.trim()) {
    return { ok: false, error: "A Sendy brand ID is required to save a draft" };
  }

  const body = new URLSearchParams();
  body.set("api_key", apiKey);
  body.set("from_name", opts.fromName);
  body.set("from_email", opts.fromEmail);
  body.set("reply_to", opts.replyTo || opts.fromEmail);
  body.set("title", opts.title);
  body.set("subject", opts.subject);
  body.set("html_text", opts.html);
  if (opts.plain) body.set("plain_text", opts.plain);
  body.set("list_ids", opts.listIds);
  if (opts.brandId?.trim()) body.set("brand_id", opts.brandId.trim());
  body.set("send_campaign", opts.send ? "1" : "0");

  try {
    const res = await fetch(`${base}/api/campaigns/create.php`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    const raw = (await res.text()).trim();
    if (/campaign (created|has been created)/i.test(raw) || /now sending/i.test(raw)) {
      return { ok: true, message: raw, sent: opts.send };
    }
    return { ok: false, error: raw || `HTTP ${res.status}` };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Sendy request failed",
    };
  }
}

/** Active subscriber count for one list; null when unavailable. */
export async function sendyActiveCount(listId: string): Promise<number | null> {
  const base = process.env.SENDY_URL?.replace(/\/$/, "");
  const apiKey = process.env.SENDY_API_KEY;
  if (!base || !apiKey || !listId) return null;
  try {
    const body = new URLSearchParams({ api_key: apiKey, list_id: listId });
    const res = await fetch(`${base}/api/subscribers/active-subscriber-count.php`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      cache: "no-store",
    });
    const raw = (await res.text()).trim();
    const n = Number(raw);
    return Number.isFinite(n) && /^\d+$/.test(raw) ? n : null;
  } catch {
    return null;
  }
}

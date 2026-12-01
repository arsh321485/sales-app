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

/**
 * Zoom Server-to-Server OAuth → create meeting.
 * Env: ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID, ZOOM_CLIENT_SECRET, optional ZOOM_USER_ID (default me)
 */

export type ZoomMeeting = {
  id: string;
  joinUrl: string;
  startUrl: string;
  topic: string;
  startTime: string;
};

export function zoomConfigured() {
  return Boolean(
    process.env.ZOOM_ACCOUNT_ID?.trim() &&
      process.env.ZOOM_CLIENT_ID?.trim() &&
      process.env.ZOOM_CLIENT_SECRET?.trim(),
  );
}

let cachedToken: { token: string; expiresAt: number } | null = null;

async function zoomAccessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.token;
  }
  const accountId = process.env.ZOOM_ACCOUNT_ID!;
  const clientId = process.env.ZOOM_CLIENT_ID!;
  const clientSecret = process.env.ZOOM_CLIENT_SECRET!;
  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const res = await fetch(
    `https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${encodeURIComponent(accountId)}`,
    {
      method: "POST",
      headers: { Authorization: `Basic ${basic}` },
    },
  );
  const data = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
    reason?: string;
    error?: string;
  };
  if (!res.ok || !data.access_token) {
    throw new Error(data.reason || data.error || `Zoom OAuth failed (${res.status})`);
  }
  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
  };
  return data.access_token;
}

export async function createZoomMeeting(opts: {
  topic: string;
  startTime: Date;
  durationMin: number;
  agenda?: string;
}): Promise<ZoomMeeting> {
  if (!zoomConfigured()) {
    throw new Error(
      "Zoom not configured (ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID, ZOOM_CLIENT_SECRET)",
    );
  }
  const token = await zoomAccessToken();
  const userId = process.env.ZOOM_USER_ID?.trim() || "me";
  const res = await fetch(`https://api.zoom.us/v2/users/${encodeURIComponent(userId)}/meetings`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      topic: opts.topic,
      type: 2,
      start_time: opts.startTime.toISOString().replace(/\.\d{3}Z$/, "Z"),
      duration: opts.durationMin,
      timezone: process.env.ZOOM_TIMEZONE || "UTC",
      agenda: opts.agenda,
      settings: {
        join_before_host: true,
        waiting_room: false,
        mute_upon_entry: true,
      },
    }),
  });
  const data = (await res.json()) as {
    id?: number | string;
    join_url?: string;
    start_url?: string;
    topic?: string;
    start_time?: string;
    message?: string;
  };
  if (!res.ok || !data.join_url || data.id == null) {
    throw new Error(data.message || `Zoom create meeting failed (${res.status})`);
  }
  return {
    id: String(data.id),
    joinUrl: data.join_url,
    startUrl: data.start_url || data.join_url,
    topic: data.topic || opts.topic,
    startTime: data.start_time || opts.startTime.toISOString(),
  };
}

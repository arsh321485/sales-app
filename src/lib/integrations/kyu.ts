/**
 * KYU / KYC vendor adapters: Persona (primary) or Sumsub.
 * Falls back to manual admin review when no vendor keys are set.
 */

export type KyuCreateResult =
  | {
      ok: true;
      provider: "persona" | "sumsub" | "manual";
      externalId: string;
      hostedUrl?: string | null;
      status: "under_review" | "submitted";
    }
  | { ok: false; error: string };

export function kyuProvider(): "persona" | "sumsub" | "manual" {
  if (process.env.PERSONA_API_KEY?.trim() && process.env.PERSONA_TEMPLATE_ID?.trim()) {
    return "persona";
  }
  if (process.env.SUMSUB_APP_TOKEN?.trim() && process.env.SUMSUB_SECRET_KEY?.trim()) {
    return "sumsub";
  }
  return "manual";
}

export function kyuConfigured() {
  return kyuProvider() !== "manual";
}

async function createPersonaInquiry(opts: {
  referenceId: string;
  email: string;
  name: string;
}): Promise<KyuCreateResult> {
  const apiKey = process.env.PERSONA_API_KEY!;
  const templateId = process.env.PERSONA_TEMPLATE_ID!;
  const res = await fetch("https://withpersona.com/api/v1/inquiries", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Persona-Version": "2023-01-05",
      "Key-Inflection": "camel",
    },
    body: JSON.stringify({
      data: {
        attributes: {
          inquiryTemplateId: templateId,
          referenceId: opts.referenceId,
          note: `customerchi KYU for ${opts.name}`,
        },
      },
      meta: {
        autoCreateAccount: true,
      },
      included: [
        {
          type: "account",
          attributes: {
            emailAddress: opts.email,
            nameFirst: opts.name.split(" ")[0] || opts.name,
            nameLast: opts.name.split(" ").slice(1).join(" ") || undefined,
          },
        },
      ],
    }),
  });
  const data = (await res.json()) as {
    data?: { id?: string; attributes?: { status?: string } };
    errors?: { title?: string; detail?: string }[];
  };
  const id = data.data?.id;
  if (!res.ok || !id) {
    const err =
      (data as { errors?: { detail?: string; title?: string }[] }).errors?.[0]?.detail ||
      (data as { errors?: { title?: string }[] }).errors?.[0]?.title ||
      `Persona error (${res.status})`;
    return { ok: false, error: err };
  }
  const hostedBase = process.env.PERSONA_HOSTED_BASE || "https://withpersona.com/verify";
  return {
    ok: true,
    provider: "persona",
    externalId: id,
    hostedUrl: `${hostedBase}?inquiry-id=${encodeURIComponent(id)}`,
    status: "under_review",
  };
}

async function createSumsubApplicant(opts: {
  referenceId: string;
  email: string;
  name: string;
}): Promise<KyuCreateResult> {
  const token = process.env.SUMSUB_APP_TOKEN!;
  // Sumsub also needs request signing with secret for production;
  // many setups use app token for server create-applicant in sandbox.
  const level = process.env.SUMSUB_LEVEL_NAME || "basic-kyu";
  const res = await fetch(
    `https://api.sumsub.com/resources/applicants?levelName=${encodeURIComponent(level)}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-App-Token": token,
      },
      body: JSON.stringify({
        externalUserId: opts.referenceId,
        email: opts.email,
        info: { firstName: opts.name.split(" ")[0], lastName: opts.name.split(" ").slice(1).join(" ") },
      }),
    },
  );
  const data = (await res.json()) as { id?: string; description?: string; code?: number };
  if (!res.ok || !data.id) {
    return { ok: false, error: data.description || `Sumsub error (${res.status})` };
  }
  return {
    ok: true,
    provider: "sumsub",
    externalId: data.id,
    hostedUrl: null,
    status: "under_review",
  };
}

export async function startKyuVerification(opts: {
  userId: string;
  email: string;
  name: string;
}): Promise<KyuCreateResult> {
  const provider = kyuProvider();
  if (provider === "persona") {
    return createPersonaInquiry({
      referenceId: opts.userId,
      email: opts.email,
      name: opts.name,
    });
  }
  if (provider === "sumsub") {
    return createSumsubApplicant({
      referenceId: opts.userId,
      email: opts.email,
      name: opts.name,
    });
  }
  return {
    ok: true,
    provider: "manual",
    externalId: `manual_${opts.userId}`,
    hostedUrl: null,
    status: "submitted",
  };
}

/** Map vendor webhook payload → internal kyuStatus */
export function mapVendorStatus(provider: string, raw: string): string | null {
  const s = raw.toLowerCase();
  if (provider === "persona") {
    if (["approved", "completed"].includes(s)) return "verified";
    if (["declined", "failed"].includes(s)) return "action_needed";
    if (["created", "pending", "needs_review", "in_review"].includes(s)) return "under_review";
  }
  if (provider === "sumsub") {
    if (["completed", "green"].includes(s)) return "verified";
    if (["rejected", "red"].includes(s)) return "action_needed";
    if (["pending", "init", "queued", "onhold"].includes(s)) return "under_review";
  }
  return null;
}

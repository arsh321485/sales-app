/**
 * OpenAI-powered organization research (SOC step 9).
 * Uses Chat Completions JSON mode — no SDK required.
 */

export type AiResearchResult = {
  company: {
    description?: string | null;
    industry?: string | null;
    subIndustry?: string | null;
    businessModel?: string | null;
    productsServices?: string | null;
    targetCustomers?: string | null;
    mainMarkets?: string | null;
    companyType?: string | null;
    employeeRange?: string | null;
    businessStage?: string | null;
    city?: string | null;
    country?: string | null;
    foundedYear?: number | null;
    opportunities?: string | null;
  };
  certifications: Array<{
    name: string;
    standard?: string | null;
    certificationBody?: string | null;
    accreditationBody?: string | null;
    status?: string | null;
    scope?: string | null;
    certificateNumber?: string | null;
    notes?: string | null;
  }>;
  contacts: Array<{
    fullName: string;
    designation?: string | null;
    department?: string | null;
    seniority?: string | null;
    email?: string | null;
    linkedinUrl?: string | null;
    notes?: string | null;
  }>;
  sources: string[];
  confidenceNotes?: string | null;
};

const SYSTEM = `You are a B2B sales research assistant for a cybersecurity / GRC / ISO consulting company.
Return ONLY valid JSON matching the schema the user provides.
Use publicly known information. Prefer accuracy over completeness.
If you are unsure, omit the field or set it null — never invent emails or certificate numbers.
For certifications, focus on ISO management-system standards (ISO 27001, 9001, 14001, 45001, SOC 2, etc.) and note accreditation bodies (IAF, UAF, IAS) when known.
Mark status as Active, Expired, Suspended, Pending, or Unknown.
List 1–5 plausible decision-maker roles (titles) only when reasonably inferable; leave email null unless widely published.
Include source reference URLs or publisher names in "sources".`;

export async function researchOrganizationWithOpenAI(params: {
  orgName: string;
  websiteDomain?: string | null;
  industry?: string | null;
  city?: string | null;
  country?: string | null;
  extraContext?: string | null;
}): Promise<AiResearchResult> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not set in the environment");
  }
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";

  const userPrompt = {
    task: "Research this organization for sales outreach and certification opportunity discovery.",
    organization: {
      name: params.orgName,
      website: params.websiteDomain ?? null,
      knownIndustry: params.industry ?? null,
      city: params.city ?? null,
      country: params.country ?? null,
      notes: params.extraContext ?? null,
    },
    responseSchema: {
      company: {
        description: "string",
        industry: "string",
        subIndustry: "string",
        businessModel: "string",
        productsServices: "string",
        targetCustomers: "string",
        mainMarkets: "string",
        companyType: "string",
        employeeRange: "string",
        businessStage: "string",
        city: "string",
        country: "string",
        foundedYear: "number|null",
        opportunities: "string — why they may need ISO/GRC/VAPT products",
      },
      certifications: [
        {
          name: "string",
          standard: "string",
          certificationBody: "string",
          accreditationBody: "string",
          status: "Active|Expired|Suspended|Pending|Unknown",
          scope: "string",
          certificateNumber: "string|null",
          notes: "string",
        },
      ],
      contacts: [
        {
          fullName: "string — use role title as name if person unknown e.g. 'CISO (Unknown)'",
          designation: "string",
          department: "string",
          seniority: "C-level|VP|Director|Manager|Individual",
          email: "string|null",
          linkedinUrl: "string|null",
          notes: "string",
        },
      ],
      sources: ["string URL or publisher"],
      confidenceNotes: "string",
    },
  };

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: JSON.stringify(userPrompt) },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `OpenAI error ${res.status}: ${errText.slice(0, 240) || res.statusText}`,
    );
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("OpenAI returned empty content");

  let parsed: AiResearchResult;
  try {
    parsed = JSON.parse(content) as AiResearchResult;
  } catch {
    throw new Error("OpenAI returned non-JSON content");
  }

  return {
    company: parsed.company ?? {},
    certifications: Array.isArray(parsed.certifications) ? parsed.certifications : [],
    contacts: Array.isArray(parsed.contacts) ? parsed.contacts : [],
    sources: Array.isArray(parsed.sources) ? parsed.sources.map(String) : [],
    confidenceNotes:
      typeof parsed.confidenceNotes === "string" ? parsed.confidenceNotes : null,
  };
}

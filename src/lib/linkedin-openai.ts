/**
 * OpenAI scorer for LinkedIn research intake.
 * Normalizes titles and scores relevance 0–100 against product filters.
 * Never invents LinkedIn URLs, emails, or phones.
 */

export type LinkedInPersonInput = {
  name: string;
  designation?: string | null;
  company?: string | null;
  industry?: string | null;
  country?: string | null;
  city?: string | null;
  linkedinUrl?: string | null;
  email?: string | null;
  phone?: string | null;
  notes?: string | null;
};

export type LinkedInScoredPerson = LinkedInPersonInput & {
  normalizedTitle: string | null;
  relevanceScore: number;
  relevanceReason: string;
  discardSuggested: boolean;
};

export type ProductFilterSnapshot = {
  kind: string;
  value: string;
};

const SYSTEM = `You are a B2B sales research assistant scoring LinkedIn people for product outreach.
Return ONLY valid JSON matching the schema.
Rules:
- Never invent LinkedIn URLs, emails, or phone numbers. Keep whatever the input provided; use null if missing.
- Do not invent people. Score only the people in the input list.
- normalizedTitle: a short cleaned job title (e.g. "Chief Information Security Officer").
- relevanceScore: integer 0–100 based on fit to the product filters (titles, industries, locations, seniority). Apply exclude_keyword harshly (near 0 if matched).
- relevanceReason: one short sentence.
- discardSuggested: true when score < 40 or an exclude keyword clearly matches.
- Preserve name, company, industry, country, city, linkedinUrl, email, phone from input (trim only).`;

export async function scoreLinkedInPeople(params: {
  productName: string;
  productCode: string;
  filters: ProductFilterSnapshot[];
  people: LinkedInPersonInput[];
}): Promise<LinkedInScoredPerson[]> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not set in the environment");
  }
  if (!params.people.length) return [];

  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";

  const userPrompt = {
    task: "Score these people for LinkedIn outreach relevance.",
    product: { name: params.productName, code: params.productCode },
    filters: params.filters,
    people: params.people.map((p, i) => ({
      index: i,
      name: p.name,
      designation: p.designation ?? null,
      company: p.company ?? null,
      industry: p.industry ?? null,
      country: p.country ?? null,
      city: p.city ?? null,
      linkedinUrl: p.linkedinUrl ?? null,
      email: p.email ?? null,
      phone: p.phone ?? null,
      notes: p.notes ?? null,
    })),
    responseSchema: {
      results: [
        {
          index: "number — matches input index",
          normalizedTitle: "string|null",
          relevanceScore: "0-100 integer",
          relevanceReason: "string",
          discardSuggested: "boolean",
        },
      ],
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
      temperature: 0.1,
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

  let parsed: { results?: Array<Record<string, unknown>> };
  try {
    parsed = JSON.parse(content) as { results?: Array<Record<string, unknown>> };
  } catch {
    throw new Error("OpenAI returned non-JSON content");
  }

  const byIndex = new Map<number, Record<string, unknown>>();
  for (const row of Array.isArray(parsed.results) ? parsed.results : []) {
    const idx = Number(row.index);
    if (Number.isFinite(idx)) byIndex.set(idx, row);
  }

  return params.people.map((p, i) => {
    const row = byIndex.get(i) ?? {};
    let score = Math.round(Number(row.relevanceScore));
    if (!Number.isFinite(score)) score = 50;
    score = Math.max(0, Math.min(100, score));
    const reason =
      typeof row.relevanceReason === "string" && row.relevanceReason.trim()
        ? row.relevanceReason.trim()
        : "No reason returned";
    const normalized =
      typeof row.normalizedTitle === "string" && row.normalizedTitle.trim()
        ? row.normalizedTitle.trim()
        : p.designation?.trim() || null;
    const discardSuggested =
      typeof row.discardSuggested === "boolean"
        ? row.discardSuggested
        : score < 40;

    return {
      name: p.name.trim(),
      designation: p.designation?.trim() || null,
      company: p.company?.trim() || null,
      industry: p.industry?.trim() || null,
      country: p.country?.trim() || null,
      city: p.city?.trim() || null,
      // Never invent — only keep input URL/email/phone
      linkedinUrl: p.linkedinUrl?.trim() || null,
      email: p.email?.trim() || null,
      phone: p.phone?.trim() || null,
      notes: p.notes?.trim() || null,
      normalizedTitle: normalized,
      relevanceScore: score,
      relevanceReason: reason,
      discardSuggested,
    };
  });
}

/** Heuristic fallback when OpenAI is unavailable — still never invents URLs. */
export function scoreLinkedInPeopleHeuristic(params: {
  filters: ProductFilterSnapshot[];
  people: LinkedInPersonInput[];
}): LinkedInScoredPerson[] {
  const titles = params.filters
    .filter((f) => f.kind === "title" || f.kind === "synonym")
    .map((f) => f.value.toLowerCase());
  const industries = params.filters
    .filter((f) => f.kind === "industry")
    .map((f) => f.value.toLowerCase());
  const excludes = params.filters
    .filter((f) => f.kind === "exclude_keyword")
    .map((f) => f.value.toLowerCase());

  return params.people.map((p) => {
    const blob = [
      p.name,
      p.designation,
      p.company,
      p.industry,
      p.notes,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    if (excludes.some((e) => e && blob.includes(e))) {
      return {
        ...trimPerson(p),
        normalizedTitle: p.designation?.trim() || null,
        relevanceScore: 10,
        relevanceReason: "Matched an exclude keyword",
        discardSuggested: true,
      };
    }

    let score = 40;
    const title = (p.designation ?? "").toLowerCase();
    if (titles.some((t) => t && title.includes(t))) score += 35;
    else if (titles.some((t) => t && blob.includes(t))) score += 20;
    if (industries.some((i) => i && (p.industry ?? "").toLowerCase().includes(i)))
      score += 15;
    score = Math.min(100, score);

    return {
      ...trimPerson(p),
      normalizedTitle: p.designation?.trim() || null,
      relevanceScore: score,
      relevanceReason: "Heuristic score (OpenAI unavailable)",
      discardSuggested: score < 40,
    };
  });
}

function trimPerson(p: LinkedInPersonInput): LinkedInPersonInput {
  return {
    name: p.name.trim(),
    designation: p.designation?.trim() || null,
    company: p.company?.trim() || null,
    industry: p.industry?.trim() || null,
    country: p.country?.trim() || null,
    city: p.city?.trim() || null,
    linkedinUrl: p.linkedinUrl?.trim() || null,
    email: p.email?.trim() || null,
    phone: p.phone?.trim() || null,
    notes: p.notes?.trim() || null,
  };
}

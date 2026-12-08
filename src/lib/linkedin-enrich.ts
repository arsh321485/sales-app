/**
 * Find missing LinkedIn URLs / emails from public search or Hunter.
 * Never invents — only returns values found in search/API results.
 */

import { canonicalizeLinkedInUrl } from "@/lib/linkedin";

export type EnrichPersonInput = {
  name: string;
  designation?: string | null;
  company?: string | null;
  linkedinUrl?: string | null;
  email?: string | null;
  country?: string | null;
};

export type EnrichResult = EnrichPersonInput & {
  linkedinUrl: string | null;
  email: string | null;
  linkedinSource: "provided" | "search" | "none";
  emailSource: "provided" | "hunter" | "none";
  enrichNotes: string[];
};

export function enrichConfigured() {
  return {
    search: Boolean(
      process.env.SERPER_API_KEY?.trim() ||
        process.env.BRAVE_API_KEY?.trim() ||
        true, // DuckDuckGo HTML fallback needs no key
    ),
    hunter: Boolean(process.env.HUNTER_API_KEY?.trim()),
    serper: Boolean(process.env.SERPER_API_KEY?.trim()),
    brave: Boolean(process.env.BRAVE_API_KEY?.trim()),
  };
}

function splitName(full: string): { first: string; last: string } {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first: "", last: "" };
  if (parts.length === 1) return { first: parts[0], last: "" };
  return { first: parts[0], last: parts[parts.length - 1] };
}

function companyDomainGuess(company: string | null | undefined): string | null {
  if (!company?.trim()) return null;
  const cleaned = company
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\b(inc|llc|ltd|limited|corp|corporation|pvt|private|co)\b/g, "")
    .trim()
    .replace(/\s+/g, "");
  if (cleaned.length < 3) return null;
  return `${cleaned}.com`;
}

/** Extract canonical LinkedIn profile URLs from arbitrary text/HTML. */
export function extractLinkedInUrls(text: string): string[] {
  const found = new Set<string>();
  const re =
    /https?:\/\/(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9_%-]+\/?/gi;
  for (const m of text.match(re) ?? []) {
    const c = canonicalizeLinkedInUrl(m);
    if (c) found.add(c);
  }
  // bare linkedin.com/in/...
  const re2 = /(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9_%-]+/gi;
  for (const m of text.match(re2) ?? []) {
    const c = canonicalizeLinkedInUrl(`https://${m.replace(/^\/\//, "")}`);
    if (c) found.add(c);
  }
  return [...found];
}

async function searchSerper(query: string): Promise<string[]> {
  const key = process.env.SERPER_API_KEY?.trim();
  if (!key) return [];
  const res = await fetch("https://google.serper.dev/search", {
    method: "POST",
    headers: {
      "X-API-KEY": key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ q: query, num: 8 }),
  });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    organic?: Array<{ link?: string; snippet?: string; title?: string }>;
  };
  const blob = (data.organic ?? [])
    .map((o) => `${o.link ?? ""} ${o.title ?? ""} ${o.snippet ?? ""}`)
    .join("\n");
  return extractLinkedInUrls(blob);
}

async function searchBrave(query: string): Promise<string[]> {
  const key = process.env.BRAVE_API_KEY?.trim();
  if (!key) return [];
  const url = new URL("https://api.search.brave.com/res/v1/web/search");
  url.searchParams.set("q", query);
  url.searchParams.set("count", "8");
  const res = await fetch(url, {
    headers: { Accept: "application/json", "X-Subscription-Token": key },
  });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    web?: { results?: Array<{ url?: string; title?: string; description?: string }> };
  };
  const blob = (data.web?.results ?? [])
    .map((o) => `${o.url ?? ""} ${o.title ?? ""} ${o.description ?? ""}`)
    .join("\n");
  return extractLinkedInUrls(blob);
}

/** Free fallback — DuckDuckGo HTML results page. */
async function searchDuckDuckGo(query: string): Promise<string[]> {
  const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (compatible; customerchi-research/1.0; +https://customerchi.com)",
    },
    cache: "no-store",
  });
  if (!res.ok) return [];
  const html = await res.text();
  // DDG wraps redirect URLs; also decode uddg=
  const urls = extractLinkedInUrls(html);
  const uddg = [...html.matchAll(/uddg=([^&"]+)/g)].map((m) => {
    try {
      return decodeURIComponent(m[1]);
    } catch {
      return "";
    }
  });
  for (const u of uddg) {
    for (const c of extractLinkedInUrls(u)) urls.push(c);
  }
  return [...new Set(urls)];
}

async function findLinkedInCandidates(person: EnrichPersonInput): Promise<{
  urls: string[];
  via: string;
}> {
  const parts = [
    `"${person.name}"`,
    person.company ? `"${person.company}"` : "",
    person.designation || "",
    "site:linkedin.com/in",
  ]
    .filter(Boolean)
    .join(" ");

  if (process.env.SERPER_API_KEY?.trim()) {
    const urls = await searchSerper(parts);
    if (urls.length) return { urls, via: "serper" };
  }
  if (process.env.BRAVE_API_KEY?.trim()) {
    const urls = await searchBrave(parts);
    if (urls.length) return { urls, via: "brave" };
  }
  const urls = await searchDuckDuckGo(parts);
  return { urls, via: "duckduckgo" };
}

/**
 * Ask OpenAI to pick the best matching LinkedIn URL from search hits.
 * It may only choose from the provided candidates — never invent a new URL.
 */
async function pickBestLinkedInUrl(params: {
  person: EnrichPersonInput;
  candidates: string[];
}): Promise<string | null> {
  if (params.candidates.length === 0) return null;
  if (params.candidates.length === 1) return params.candidates[0];

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return params.candidates[0];

  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "Pick the LinkedIn profile URL that best matches the person. You MUST choose only from candidates. If none match, return chosen: null. Never invent a URL.",
        },
        {
          role: "user",
          content: JSON.stringify({
            person: {
              name: params.person.name,
              title: params.person.designation,
              company: params.person.company,
            },
            candidates: params.candidates,
            responseSchema: { chosen: "string from candidates | null", reason: "string" },
          }),
        },
      ],
    }),
  });
  if (!res.ok) return params.candidates[0];
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  try {
    const parsed = JSON.parse(
      data.choices?.[0]?.message?.content ?? "{}",
    ) as { chosen?: string | null };
    const chosen = parsed.chosen ? canonicalizeLinkedInUrl(parsed.chosen) : null;
    if (chosen && params.candidates.includes(chosen)) return chosen;
  } catch {
    /* fall through */
  }
  return params.candidates[0];
}

async function findEmailHunter(person: EnrichPersonInput): Promise<{
  email: string | null;
  note: string;
}> {
  const key = process.env.HUNTER_API_KEY?.trim();
  if (!key) return { email: null, note: "Hunter not configured" };

  const { first, last } = splitName(person.name);
  if (!first) return { email: null, note: "Need a first name for Hunter" };

  const domain =
    companyDomainGuess(person.company) ||
    (person.email?.includes("@")
      ? person.email.split("@")[1]
      : null);
  if (!domain) {
    return { email: null, note: "Need company name to guess domain for Hunter" };
  }

  const url = new URL("https://api.hunter.io/v2/email-finder");
  url.searchParams.set("domain", domain);
  url.searchParams.set("first_name", first);
  if (last) url.searchParams.set("last_name", last);
  url.searchParams.set("api_key", key);

  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    return { email: null, note: `Hunter HTTP ${res.status}` };
  }
  const data = (await res.json()) as {
    data?: { email?: string; score?: number };
  };
  const email = data.data?.email?.trim().toLowerCase() || null;
  if (!email) return { email: null, note: `Hunter found nothing for ${domain}` };
  const score = data.data?.score;
  return {
    email,
    note: `Hunter (${domain}${score != null ? `, score ${score}` : ""})`,
  };
}

export async function enrichPerson(
  person: EnrichPersonInput,
): Promise<EnrichResult> {
  const notes: string[] = [];
  let linkedinUrl = person.linkedinUrl
    ? canonicalizeLinkedInUrl(person.linkedinUrl)
    : null;
  let linkedinSource: EnrichResult["linkedinSource"] = linkedinUrl
    ? "provided"
    : "none";
  let email = person.email?.trim().toLowerCase() || null;
  let emailSource: EnrichResult["emailSource"] = email ? "provided" : "none";

  if (!linkedinUrl) {
    try {
      const { urls, via } = await findLinkedInCandidates(person);
      if (urls.length) {
        const picked = await pickBestLinkedInUrl({
          person,
          candidates: urls,
        });
        if (picked) {
          linkedinUrl = picked;
          linkedinSource = "search";
          notes.push(`LinkedIn found via ${via}`);
        } else {
          notes.push(`Search (${via}) returned no confident LinkedIn match`);
        }
      } else {
        notes.push(`No LinkedIn URL found via ${via}`);
      }
    } catch (e) {
      notes.push(
        `LinkedIn search failed: ${e instanceof Error ? e.message : "error"}`,
      );
    }
  }

  if (!email && process.env.HUNTER_API_KEY?.trim()) {
    try {
      const h = await findEmailHunter(person);
      if (h.email) {
        email = h.email;
        emailSource = "hunter";
        notes.push(h.note);
      } else {
        notes.push(h.note);
      }
    } catch (e) {
      notes.push(
        `Hunter failed: ${e instanceof Error ? e.message : "error"}`,
      );
    }
  } else if (!email) {
    notes.push("Email not found (set HUNTER_API_KEY for email finder)");
  }

  return {
    name: person.name,
    designation: person.designation ?? null,
    company: person.company ?? null,
    country: person.country ?? null,
    linkedinUrl,
    email,
    linkedinSource,
    emailSource,
    enrichNotes: notes,
  };
}

export async function enrichPeople(
  people: EnrichPersonInput[],
): Promise<EnrichResult[]> {
  const out: EnrichResult[] = [];
  // Sequential to stay polite with free search endpoints
  for (const p of people) {
    out.push(await enrichPerson(p));
    await new Promise((r) => setTimeout(r, 350));
  }
  return out;
}

/** LinkedIn connection-tracker constants and helpers. */

export const LINKEDIN_STATUSES = [
  "not_contacted",
  "request_sent",
  "pending",
  "approved",
  "withdrawn",
  "rejected",
] as const;

export type LinkedInStatus = (typeof LINKEDIN_STATUSES)[number];

export const FILTER_KINDS = [
  "title",
  "synonym",
  "industry",
  "country",
  "city",
  "seniority",
  "company_size",
  "exclude_keyword",
] as const;

export type FilterKind = (typeof FILTER_KINDS)[number];

/** Days after request_sent/pending before a lead is overdue. */
export const OVERDUE_DAYS = 14;

const TRANSITIONS: Record<LinkedInStatus, LinkedInStatus[]> = {
  not_contacted: ["request_sent"],
  request_sent: ["pending", "withdrawn"],
  pending: ["approved", "withdrawn", "rejected"],
  approved: [],
  withdrawn: ["not_contacted", "request_sent"],
  rejected: ["not_contacted"],
};

export function isLinkedInStatus(v: string): v is LinkedInStatus {
  return (LINKEDIN_STATUSES as readonly string[]).includes(v);
}

export function canTransition(from: string, to: string, allowCorrection = true): boolean {
  if (!isLinkedInStatus(from) || !isLinkedInStatus(to)) return false;
  if (from === to) return false;
  if (TRANSITIONS[from].includes(to)) return true;
  // Super can correct to any other status
  return allowCorrection;
}

export function statusLabel(status: string): string {
  const map: Record<string, string> = {
    not_contacted: "Not contacted",
    request_sent: "Request sent",
    pending: "Pending approval",
    approved: "Approved",
    withdrawn: "Withdrawn",
    rejected: "Rejected",
  };
  return map[status] ?? status;
}

export function filterKindLabel(kind: string): string {
  const map: Record<string, string> = {
    title: "Target title",
    synonym: "Title synonym",
    industry: "Industry",
    country: "Country",
    city: "City",
    seniority: "Seniority",
    company_size: "Company size",
    exclude_keyword: "Exclude keyword",
  };
  return map[kind] ?? kind;
}

/** Canonical LinkedIn profile URL for dedupe. */
export function canonicalizeLinkedInUrl(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  let url = s;
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./i, "").toLowerCase();
    if (!host.includes("linkedin.com")) return null;
    const path = u.pathname.replace(/\/+$/, "").toLowerCase();
    const m = path.match(/\/in\/([^/]+)/);
    if (!m) return null;
    return `https://www.linkedin.com/in/${m[1]}`;
  } catch {
    return null;
  }
}

export function overdueCutoff(days = OVERDUE_DAYS): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d;
}

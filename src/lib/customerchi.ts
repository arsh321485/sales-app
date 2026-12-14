/** customerchi.com domain constants — from production handover */

export const CHI_BRAND = {
  amber: "#F8AC1B",
  orange: "#F36523",
  ink: "#241F21",
  blue: "#1D4DA3",
  pink: "#FADCEB",
  redFlag: "#D92D20",
} as const;

export const CHI_ROLES = [
  "Seller",
  "ProductAdmin",
  "SuperAdmin",
] as const;

export const CYCLE_STEPS = [
  {
    id: "1_prospecting",
    n: 1,
    label: "Prospecting",
    short: "Research team and seller",
    paid: false,
  },
  {
    id: "2_discovery",
    n: 2,
    label: "Discovery and qualification",
    short: "Seller",
    paid: true,
    deliverable: "discovery_call",
    rateKey: "discoveryRateUsd" as const,
  },
  {
    id: "3_demo",
    n: 3,
    label: "Presentation and demo",
    short: "Seller",
    paid: true,
    deliverable: "demo",
    rateKey: "demoRateUsd" as const,
  },
  {
    id: "4_proposal",
    n: 4,
    label: "Proposal and quotation",
    short: "Seller and buyer",
    paid: true,
    deliverable: "signup",
    rateKey: "signupRateUsd" as const,
  },
] as const;

export const RATE_CARD_USD = {
  discovery_call: 40,
  demo: 120,
  signup: 150,
  adoption: 60,
  renewal: 100,
  new_product: 150,
} as const;

export const QUIZ_PASS_MARK = 4; // of 5
export const NOTES_DUE_HOURS = 1;
export const CHECKIN_REMINDER_HOUR = 10;

export const FREE_MAIL_DOMAINS = new Set([
  "gmail.com",
  "yahoo.com",
  "hotmail.com",
  "outlook.com",
  "live.com",
  "icloud.com",
  "mail.com",
  "aol.com",
  "protonmail.com",
  "proton.me",
  "yandex.com",
  "gmx.com",
]);

export function isCorporateEmail(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@")[1];
  if (!domain) return false;
  return !FREE_MAIL_DOMAINS.has(domain);
}

export function isSellerRole(role: string) {
  return role === "Seller" || role === "SalesMember" || role === "SocialMediaManager";
}

export function isProductAdminRole(role: string) {
  return role === "ProductAdmin" || role === "SalesManager";
}

export function isSuperAdminRole(role: string) {
  return role === "SuperAdmin";
}

export function localDayKey(d = new Date(), _tz = "Asia/Dubai") {
  // YYYY-MM-DD in local runtime (server); sellers set timezone later
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export const TRAINING_MODULES = [
  { order: 1, slug: "basics", title: "Product basics" },
  { order: 2, slug: "who-buys", title: "Who buys it" },
  { order: 3, slug: "pitch", title: "The pitch" },
  { order: 4, slug: "demo", title: "Running a demo" },
  { order: 5, slug: "objections", title: "Handling objections" },
  { order: 6, slug: "quiz", title: "Certification quiz" },
] as const;

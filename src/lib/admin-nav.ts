import { isSuperAdminRole } from "@/lib/customerchi";

export type AdminNavItem = {
  href: string;
  label: string;
  /** Extra path prefixes that keep this item highlighted */
  match?: string[];
  /** When true, only highlight on an exact path match */
  exact?: boolean;
};

export type AdminNavGroup = {
  title: string;
  items: AdminNavItem[];
};

const prospectsMatch = ["/admin/prospects", "/research", "/leads"];
const clientsMatch = ["/admin/clients", "/clients"];

/** Super admin sees platform-wide tools only — no product-admin shortcuts. */
const SUPER_NAV: AdminNavGroup[] = [
  {
    title: "Platform",
    items: [{ href: "/super", label: "Overview" }],
  },
  {
    title: "People",
    items: [
      { href: "/admin/sellers", label: "Sellers" },
      { href: "/admin/performance", label: "Seller performance" },
      { href: "/admin/product-admins", label: "Product admins" },
      { href: "/admin/users", label: "Users and access" },
      { href: "/admin/kyu", label: "Know your user" },
    ],
  },
  {
    title: "Products",
    items: [
      { href: "/admin/products", label: "Products and kit" },
      { href: "/admin/training", label: "Training" },
      { href: "/admin/campaigns", label: "Campaigns" },
    ],
  },
  {
    title: "Sales",
    items: [
      { href: "/admin/prospects", label: "Prospect data", match: prospectsMatch },
      { href: "/admin/import", label: "Import prospects" },
      { href: "/admin/clients", label: "Clients", match: clientsMatch },
      { href: "/admin/goals", label: "Goals" },
      { href: "/admin/tasks", label: "Day plans" },
      { href: "/partnership", label: "Partnership quotes" },
    ],
  },
  {
    title: "LinkedIn",
    items: [
      { href: "/admin/linkedin", label: "Dashboard", exact: true },
      {
        href: "/admin/linkedin/leads",
        label: "Connection leads",
        match: ["/admin/linkedin/leads"],
      },
      { href: "/admin/linkedin/research", label: "Research" },
      { href: "/admin/linkedin/filters", label: "Research filters" },
      { href: "/admin/linkedin/import", label: "CSV import" },
    ],
  },
  {
    title: "Channels",
    items: [
      { href: "/admin/social", label: "Social media" },
      { href: "/admin/automations", label: "Automations" },
      { href: "/admin/integrations", label: "Integrations" },
    ],
  },
  {
    title: "Money",
    items: [{ href: "/admin/payouts", label: "Payouts" }],
  },
];

/** Product admin: only assigned products — no platform-wide controls. */
const PRODUCT_ADMIN_NAV: AdminNavGroup[] = [
  {
    title: "Your products",
    items: [{ href: "/admin/overview", label: "Overview" }],
  },
  {
    title: "Sellers",
    items: [
      { href: "/admin/sellers", label: "Seller management" },
      { href: "/admin/performance", label: "Seller performance" },
      { href: "/admin/goals", label: "Goals" },
      { href: "/admin/tasks", label: "Day plans" },
      { href: "/admin/kyu", label: "Know your user" },
    ],
  },
  {
    title: "Products",
    items: [
      { href: "/admin/products", label: "Products and kit" },
      { href: "/admin/training", label: "Training" },
      { href: "/admin/campaigns", label: "Campaigns" },
    ],
  },
  {
    title: "Sales",
    items: [
      { href: "/admin/prospects", label: "Prospect data", match: prospectsMatch },
      { href: "/admin/import", label: "Import prospects" },
      { href: "/admin/clients", label: "Clients", match: clientsMatch },
      { href: "/admin/social", label: "Social media" },
    ],
  },
  {
    title: "Money",
    items: [
      { href: "/admin/payouts", label: "Payouts" },
      { href: "/admin/integrations", label: "Integrations" },
    ],
  },
];

export function adminNavFor(role: string): AdminNavGroup[] {
  return isSuperAdminRole(role) ? SUPER_NAV : PRODUCT_ADMIN_NAV;
}

export function adminHomeFor(role: string): string {
  return isSuperAdminRole(role) ? "/super" : "/admin/overview";
}

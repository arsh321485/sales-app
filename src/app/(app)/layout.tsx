import { AdminChrome } from "@/components/chi/admin-shell";

export const dynamic = "force-dynamic";

/**
 * Legacy CRM pages (research detail, leads, closure…) now open inside the same
 * Super / Product admin chrome — the old "Pipeline OS" sidebar is gone.
 * Non-managers are redirected by AdminChrome.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  return <AdminChrome>{children}</AdminChrome>;
}

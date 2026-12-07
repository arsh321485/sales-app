import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Prospect data lives in the admin workspace now. */
export default async function ResearchIndexRedirect({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const sp = await searchParams;
  const q = new URLSearchParams();
  if (sp.q) q.set("q", sp.q);
  if (sp.status) q.set("status", sp.status);
  const qs = q.toString();
  redirect(qs ? `/admin/prospects?${qs}` : "/admin/prospects");
}

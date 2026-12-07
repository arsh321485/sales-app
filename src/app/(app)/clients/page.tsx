import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Client list lives in the admin workspace now. */
export default async function ClientsIndexRedirect({
  searchParams,
}: {
  searchParams: Promise<{ product?: string }>;
}) {
  const sp = await searchParams;
  redirect(
    sp.product
      ? `/admin/clients?product=${encodeURIComponent(sp.product)}`
      : "/admin/clients",
  );
}

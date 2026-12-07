import { redirect } from "next/navigation";
import { requireManager } from "@/lib/auth";
import { adminHomeFor } from "@/lib/admin-nav";

export const dynamic = "force-dynamic";

export default async function AdminIndexPage() {
  const user = await requireManager();
  redirect(adminHomeFor(user.role));
}

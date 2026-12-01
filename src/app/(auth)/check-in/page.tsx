import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { CheckInClient } from "@/components/chi/check-in-client";

export const dynamic = "force-dynamic";

export default async function CheckInPage() {
  const user = await requireUser();
  if (!user.emailVerified) redirect("/signup/verify");
  return <CheckInClient name={user.name} />;
}

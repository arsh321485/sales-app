import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import {
  isSellerRole,
  isProductAdminRole,
  isSuperAdminRole,
} from "@/lib/customerchi";
import { LandingPage } from "@/components/chi/landing-page";

export const dynamic = "force-dynamic";

export default async function PublicLandingPage() {
  const user = await getSessionUser();
  if (user) {
    if (isSuperAdminRole(user.role)) redirect("/super");
    if (isProductAdminRole(user.role)) redirect("/admin/overview");
    if (isSellerRole(user.role)) redirect("/check-in");
    redirect("/today");
  }

  return <LandingPage />;
}

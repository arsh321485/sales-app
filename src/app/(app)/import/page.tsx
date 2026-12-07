import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Import now opens inside the admin workspace. */
export default function ImportRedirect() {
  redirect("/admin/import");
}

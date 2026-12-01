import { requireManager } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AdminShell } from "@/components/chi/admin-shell";
import { KyuAdminList } from "@/components/chi/kyu-admin-list";

export const dynamic = "force-dynamic";

export default async function AdminKyuPage() {
  await requireManager();
  const sellers = await prisma.user.findMany({
    where: {
      role: { in: ["Seller", "SalesMember"] },
      kyuStatus: { not: "not_started" },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      name: true,
      email: true,
      kyuStatus: true,
      kyuProvider: true,
      kyuExternalId: true,
      bankAccountName: true,
      bankIban: true,
      kyuIdDocUrl: true,
      kyuAddressDocUrl: true,
      kyuBankLetterUrl: true,
    },
  });

  return (
    <AdminShell eyebrow="Admin · Know your user" title="Identity checks">
      <p className="text-[15px] text-[#5C5557]">
        Vendor webhooks update status automatically when Persona/Sumsub are configured.
        Otherwise approve or request action here.
      </p>
      <KyuAdminList
        rows={sellers.map((s) => ({
          ...s,
          bankIban: s.bankIban ? `${s.bankIban.slice(0, 4)}…` : null,
        }))}
      />
    </AdminShell>
  );
}

import { SellerNav } from "@/components/chi/seller-nav";
import { SellerTopBar } from "@/components/chi/seller-top-bar";
import { requireSeller } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function SellerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireSeller();
  const [flagCount, prospectCount, workedCount] = await Promise.all([
    prisma.notification.count({
      where: { userId: user.id, isRead: false, priority: "High" },
    }),
    prisma.lead.count({
      where: {
        isDeleted: false,
        ownerId: user.id,
        workList: "Prospect",
      },
    }),
    prisma.lead.count({
      where: {
        isDeleted: false,
        ownerId: user.id,
        workList: "Prospect",
        NOT: { cycleStep: "1_prospecting" },
      },
    }),
  ]);

  return (
    <div className="flex min-h-screen bg-[#FFF8F2]">
      <SellerNav
        user={{ name: user.name, role: user.role }}
        flagCount={flagCount}
      />
      <main className="min-w-0 flex-1 overflow-x-hidden px-5 py-5 lg:px-8">
        <SellerTopBar
          prospectsThisWeek={prospectCount || 100}
          worked={workedCount}
          checkedInAt={user.lastCheckInAt}
        />
        {children}
      </main>
    </div>
  );
}

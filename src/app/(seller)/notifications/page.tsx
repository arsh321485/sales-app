import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function SellerNotificationsPage() {
  const user = await requireUser();
  const rows = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--orange)]">
          Bell
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">Notifications</h1>
      </div>
      <ul className="space-y-2">
        {rows.map((n) => (
          <li
            key={n.id}
            className={`chi-card p-4 text-sm ${
              n.priority === "High" ? "border-[var(--red-flag)]" : ""
            }`}
          >
            <p className="font-semibold">{n.title}</p>
            {n.body ? <p className="mt-1 text-[var(--muted)]">{n.body}</p> : null}
            <p className="mt-1 text-xs text-[var(--muted)]">
              {n.eventType} · {n.createdAt.toLocaleString("en-GB")}
            </p>
          </li>
        ))}
        {rows.length === 0 ? (
          <li className="chi-card p-6 text-sm text-[var(--muted)]">No notifications yet.</li>
        ) : null}
      </ul>
    </div>
  );
}

import { prisma } from "@/lib/db";
import { requireCheckedIn } from "@/lib/auth";
import { startOfWeek, endOfWeek, format, addDays } from "date-fns";

export const dynamic = "force-dynamic";

export default async function SellerCalendarPage() {
  const user = await requireCheckedIn();
  const start = startOfWeek(new Date(), { weekStartsOn: 1 });
  const end = endOfWeek(new Date(), { weekStartsOn: 1 });

  const [meetings, demos] = await Promise.all([
    prisma.meeting.findMany({
      where: {
        scheduledAt: { gte: start, lte: end },
        OR: [{ ownerId: user.id }, { lead: { ownerId: user.id } }],
      },
      include: { lead: { include: { organization: true } } },
    }),
    prisma.demo.findMany({
      where: {
        scheduledAt: { gte: start, lte: end },
        OR: [{ ownerId: user.id }, { lead: { ownerId: user.id } }],
      },
      include: { lead: { include: { organization: true } } },
    }),
  ]);

  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const events = [
    ...meetings.map((m) => ({
      id: m.id,
      day: m.scheduledAt ? format(m.scheduledAt, "yyyy-MM-dd") : "",
      label: `Meeting · ${m.lead.organization.orgName}`,
      time: m.scheduledAt ? format(m.scheduledAt, "HH:mm") : "",
      color: "var(--blue)",
    })),
    ...demos.map((d) => ({
      id: d.id,
      day: d.scheduledAt ? format(d.scheduledAt, "yyyy-MM-dd") : "",
      label: `Demo · ${d.lead.organization.orgName}`,
      time: d.scheduledAt ? format(d.scheduledAt, "HH:mm") : "",
      color: "var(--orange)",
    })),
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--orange)]">
          Seller · Calendar
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">Week view</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Colour by meeting type. Zoom + invite stubs wire in with integrations.
        </p>
      </div>
      <div className="grid gap-2 md:grid-cols-7">
        {days.map((d) => {
          const key = format(d, "yyyy-MM-dd");
          const dayEvents = events.filter((e) => e.day === key);
          return (
            <div key={key} className="chi-card min-h-40 p-3">
              <p className="text-xs font-semibold text-[var(--muted)]">
                {format(d, "EEE d")}
              </p>
              <ul className="mt-2 space-y-1">
                {dayEvents.map((e) => (
                  <li
                    key={e.id}
                    className="rounded-lg px-2 py-1 text-[11px] font-medium text-white"
                    style={{ background: e.color }}
                  >
                    {e.time} {e.label}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}

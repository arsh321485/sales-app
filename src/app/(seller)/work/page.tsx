import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireCheckedIn } from "@/lib/auth";
import { CYCLE_STEPS } from "@/lib/customerchi";
import { WorkBoard } from "@/components/chi/work-board";

export const dynamic = "force-dynamic";

export default async function WorkPage({
  searchParams,
}: {
  searchParams: Promise<{ lead?: string; list?: string }>;
}) {
  const user = await requireCheckedIn();
  const sp = await searchParams;
  const list = sp.list === "clients" ? "Client" : "Prospect";

  const leads = await prisma.lead.findMany({
    where: {
      isDeleted: false,
      ownerId: user.id,
      workList: list,
    },
    include: {
      organization: true,
      product: true,
      contact: true,
    },
    orderBy: { updatedAt: "desc" },
    take: 100,
  });

  const selectedId = sp.lead && leads.some((l) => l.id === sp.lead) ? sp.lead : leads[0]?.id;

  const selected = leads.find((l) => l.id === selectedId) ?? null;

  let activities: {
    id: string;
    activityType: string;
    title: string;
    detail: string | null;
    occurredAt: string;
  }[] = [];
  if (selected) {
    const rows = await prisma.activity.findMany({
      where: { leadId: selected.id },
      orderBy: { occurredAt: "desc" },
      take: 30,
    });
    activities = rows.map((a) => ({
      id: a.id,
      activityType: a.activityType,
      title: a.title,
      detail: a.detail,
      occurredAt: a.occurredAt.toISOString(),
    }));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1
            className="text-[clamp(28px,3.5vw,36px)] font-bold leading-[1.1]"
            style={{ fontStretch: "118%" }}
          >
            Work
          </h1>
          <p className="mt-1 text-[15px] text-[#5C5557]">
            Your prospects for this week and every company you are working on.
          </p>
        </div>
        <div className="flex rounded-[3px] border border-[#E7E2E3] bg-white p-1 text-sm">
          <Link
            href="/work?list=prospects"
            className={`rounded-[3px] px-4 py-1.5 font-semibold ${
              list === "Prospect" ? "bg-[var(--blue)] text-white" : "text-[#5C5557]"
            }`}
          >
            Prospects
          </Link>
          <Link
            href="/work?list=clients"
            className={`rounded-[3px] px-4 py-1.5 font-semibold ${
              list === "Client" ? "bg-[var(--amber)] text-[var(--ink)]" : "text-[#5C5557]"
            }`}
          >
            Clients
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {CYCLE_STEPS.map((s) => (
          <span
            key={s.id}
            className="chi-pill border border-[var(--border)] bg-white text-[var(--ink)]"
          >
            {s.n}. {s.label}
          </span>
        ))}
      </div>

      <WorkBoard
        list={list}
        leads={leads.map((l) => ({
          id: l.id,
          leadCode: l.leadCode,
          company: l.organization.orgName,
          productName: l.product.name,
          productHideRegulator: l.product.hideRegulatorClauses,
          cycleStep: l.cycleStep,
          contactName: l.contact?.fullName ?? null,
          contactEmail: l.contact?.email ?? null,
          researchSummary: l.researchSummary ?? l.organization.description,
          whyTheyNeedIt: l.whyTheyNeedIt,
          regulatorMandate: l.regulatorMandate,
          complianceReq: l.complianceReq,
          clientLifecycle: l.clientLifecycle,
          nextAction: l.nextAction,
        }))}
        selectedId={selectedId ?? null}
        activities={activities}
      />
    </div>
  );
}

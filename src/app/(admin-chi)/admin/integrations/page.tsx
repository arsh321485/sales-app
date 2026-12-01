import { requireManager } from "@/lib/auth";
import { integrationsStatus } from "@/lib/integrations/status";
import { AdminShell } from "@/components/chi/admin-shell";
import { IntegrationsActions } from "@/components/chi/integrations-actions";

export const dynamic = "force-dynamic";

export default async function AdminIntegrationsPage() {
  await requireManager();
  const status = integrationsStatus();

  return (
    <AdminShell eyebrow="Admin · Integrations" title="Connected systems">
      <p className="text-[15px] text-[#5C5557]">
        Keys live in server env. This page shows live status and lets you fire Slack daily
        cards.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Object.entries(status).map(([key, val]) => (
          <div
            key={key}
            className="rounded-md border border-[#E7E2E3] bg-white p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold capitalize">{key}</h2>
              <span
                className={`rounded-[3px] px-2 py-0.5 text-xs font-semibold ${
                  val.configured
                    ? "bg-emerald-50 text-emerald-800"
                    : "bg-[#FEF3DD] text-[#8A5A00]"
                }`}
              >
                {val.configured ? "Connected" : "Not configured"}
              </span>
            </div>
            <p className="mt-2 text-sm text-[#5C5557]">{val.detail}</p>
            {"provider" in val && val.provider ? (
              <p className="mt-1 text-xs text-[#7A7275]">Provider: {val.provider}</p>
            ) : null}
          </div>
        ))}
      </div>
      <IntegrationsActions />
    </AdminShell>
  );
}

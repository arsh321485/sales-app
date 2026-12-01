import { requireUser } from "@/lib/auth";
import { KyuForm } from "@/components/chi/kyu-form";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const user = await requireUser();

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--orange)]">
          Seller · Account settings
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">Profile & KYU</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          No money is paid until Know your user is verified.
        </p>
      </div>

      <section className="chi-card p-5">
        <h2 className="font-semibold">Profile</h2>
        <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-[var(--muted)]">Name</dt>
            <dd className="font-medium">{user.name}</dd>
          </div>
          <div>
            <dt className="text-[var(--muted)]">Email</dt>
            <dd className="font-medium">{user.email}</dd>
          </div>
          <div>
            <dt className="text-[var(--muted)]">Country</dt>
            <dd className="font-medium">{user.country ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-[var(--muted)]">KYU status</dt>
            <dd className="font-medium">{user.kyuStatus.replace(/_/g, " ")}</dd>
          </div>
        </dl>
      </section>

      <section className="chi-card p-5">
        <h2 className="font-semibold">Know your user</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Upload ID, proof of address and bank letter. Statuses: not started → submitted →
          under review → verified.
        </p>
        <KyuForm />
      </section>
    </div>
  );
}

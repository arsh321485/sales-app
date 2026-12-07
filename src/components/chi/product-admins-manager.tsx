"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Spinner } from "@/components/chi/busy-button";

type Admin = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  assignments: Record<string, "lead" | "backup">;
};
type Product = { id: string; code: string; label: string };

export function ProductAdminsManager({
  admins,
  products,
}: {
  admins: Admin[];
  products: Product[];
}) {
  const router = useRouter();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function change(userId: string, productId: string, value: string) {
    const key = `${userId}:${productId}`;
    setBusyKey(key);
    setError(null);
    const res =
      value === "none"
        ? await fetch(
            `/api/admin/chi/product-admins?userId=${userId}&productId=${productId}`,
            { method: "DELETE" },
          )
        : await fetch("/api/admin/chi/product-admins", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userId, productId, coverage: value }),
          });
    const data = await res.json().catch(() => ({}));
    setBusyKey(null);
    if (!res.ok) {
      setError(data.error || "Could not update assignment");
      return;
    }
    router.refresh();
  }

  if (!admins.length) {
    return (
      <p className="text-sm text-[#5C5557]">
        No product admins yet. Create a user with role <strong>ProductAdmin</strong>{" "}
        under Users and access, then assign products here.
      </p>
    );
  }

  return (
    <div>
      {error ? (
        <p className="mb-3 text-sm font-semibold text-[var(--red-flag)]">{error}</p>
      ) : null}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-[11px] uppercase tracking-wide text-[#7A7275]">
            <tr>
              <th className="pb-2 pr-4">Product admin</th>
              {products.map((p) => (
                <th key={p.id} className="pb-2 pr-4">
                  {p.code}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0E8EA]">
            {admins.map((a) => (
              <tr key={a.id} className={a.isActive ? "" : "opacity-60"}>
                <td className="py-3 pr-4">
                  <p className="font-semibold">{a.name}</p>
                  <p className="text-xs text-[#7A7275]">{a.email}</p>
                </td>
                {products.map((p) => {
                  const key = `${a.id}:${p.id}`;
                  const value = a.assignments[p.id] ?? "none";
                  return (
                    <td key={p.id} className="py-3 pr-4">
                      <div className="flex items-center gap-1.5">
                        <select
                          className="lp-field !min-h-9 !px-2 text-sm"
                          value={value}
                          disabled={busyKey === key}
                          onChange={(e) => void change(a.id, p.id, e.target.value)}
                        >
                          <option value="none">—</option>
                          <option value="lead">Lead</option>
                          <option value="backup">Backup</option>
                        </select>
                        {busyKey === key ? <Spinner className="h-3.5 w-3.5" /> : null}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

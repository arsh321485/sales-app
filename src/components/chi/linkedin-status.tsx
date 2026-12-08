"use client";

import { statusLabel } from "@/lib/linkedin";

const tones: Record<string, string> = {
  not_contacted: "bg-[#F3EFF0] text-[#5C5557]",
  request_sent: "bg-[#FEF3DD] text-[#8A5A00]",
  pending: "bg-amber-50 text-amber-900",
  approved: "bg-emerald-50 text-emerald-800",
  withdrawn: "bg-[#F3EFF0] text-[#7A7275]",
  rejected: "bg-rose-50 text-rose-800",
};

export function LinkedInStatusPill({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-[3px] px-2 py-0.5 text-xs font-semibold ${
        tones[status] ?? tones.not_contacted
      }`}
    >
      {statusLabel(status)}
    </span>
  );
}

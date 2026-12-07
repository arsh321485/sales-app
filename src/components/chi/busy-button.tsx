"use client";

/** Button that clearly shows a processing state while an async action runs. */
export function BusyButton({
  busy,
  idleLabel,
  busyLabel,
  className = "lp-btn lp-btn-amber",
  disabled,
  onClick,
  type = "button",
}: {
  busy: boolean;
  idleLabel: React.ReactNode;
  busyLabel?: React.ReactNode;
  className?: string;
  disabled?: boolean;
  onClick?: () => void;
  type?: "button" | "submit";
}) {
  return (
    <button
      type={type}
      disabled={busy || disabled}
      aria-busy={busy}
      onClick={onClick}
      className={`${className} inline-flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-60`}
    >
      {busy ? <Spinner /> : null}
      {busy ? (busyLabel ?? "Working…") : idleLabel}
    </button>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden
      className={`h-4 w-4 animate-spin ${className}`}
      viewBox="0 0 24 24"
      fill="none"
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeWidth="3"
        opacity="0.25"
      />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Text-style action (Pause / Activate / Dismiss) with inline spinner. */
export function BusyLink({
  busy,
  label,
  busyLabel,
  className = "text-sm font-semibold text-[var(--blue)]",
  onClick,
}: {
  busy: boolean;
  label: React.ReactNode;
  busyLabel?: React.ReactNode;
  className?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={busy}
      aria-busy={busy}
      onClick={onClick}
      className={`${className} inline-flex items-center gap-1.5 disabled:cursor-wait disabled:opacity-60`}
    >
      {busy ? <Spinner className="h-3.5 w-3.5" /> : null}
      {busy ? (busyLabel ?? "Saving…") : label}
    </button>
  );
}

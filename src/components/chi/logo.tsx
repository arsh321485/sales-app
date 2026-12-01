/** Option A — “The Road” mark from Brand · Logo options (chosen) */
export function ChiLogo({
  className = "",
  markOnly = false,
  inverted = false,
}: {
  className?: string;
  markOnly?: boolean;
  inverted?: boolean;
}) {
  const text = inverted ? "text-white" : "text-[var(--ink)]";
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <svg
        aria-hidden
        width="28"
        height="28"
        viewBox="0 0 64 64"
        className="block shrink-0"
      >
        <rect width="64" height="64" rx="6" fill="#241F21" />
        <path
          d="M45.5 21.5 A16 16 0 1 0 45.5 42.5"
          fill="none"
          stroke="#F8AC1B"
          strokeWidth="9"
        />
        <path
          d="M45.5 21.5 A16 16 0 1 0 45.5 42.5"
          fill="none"
          stroke="#241F21"
          strokeWidth="1.6"
          strokeDasharray="3.2 3.2"
        />
        <circle cx="51" cy="32" r="4.5" fill="#F36523" />
      </svg>
      {markOnly ? null : (
        <span
          className={`whitespace-nowrap text-[19px] font-bold tracking-tight ${text}`}
          style={{ fontStretch: "118%" }}
        >
          customerchi
          <span className="font-medium opacity-60">.com</span>
        </span>
      )}
    </div>
  );
}
